import { existsSync, readFileSync } from "node:fs";
import { constants } from "node:os";
import { delimiter, join, resolve } from "node:path";
import {
	AutoConfigDetectionError,
	assertCfBuildSupported,
	getDetailsForAutoConfig,
	runAutoConfig,
} from "@cloudflare/autoconfig";
import satisfies from "semver/functions/satisfies.js";
import { parse as parseShell } from "shell-quote";
import { x } from "tinyexec";
import { CliExit } from "./cli-exit.js";
import { confirm, prompt, select } from "./dialog.js";
import { isNonInteractiveOrCI } from "./interactive.js";
import { resolveNpmLauncher } from "./npm-launcher.js";
import { createChildProcessController } from "./process.js";
import { log } from "./ui/log.js";
import { maybeApplyVinextCommandOverrides } from "./vinext.js";
import { maybeMigrateWranglerProject } from "./wrangler-migration.js";
import type {
	AutoConfigContext,
	AutoConfigDetails,
	AutoConfigSummary,
} from "@cloudflare/autoconfig";

/**
 * Where a project command's own output goes. cf's messages go to stderr
 * unless silent; "inherit" hands the terminal to the command, as `cf dev`
 * does.
 */
export type CommandOutput = "inherit" | "stderr" | "silent";
export interface CommandOutputOptions {
	output?: CommandOutput;
}

export interface ProjectPreparationOptions extends CommandOutputOptions {
	dryRun?: boolean;
	onDetectionError?: (error: AutoConfigDetectionError) => void;
}

export interface RunProjectCommandOptions extends CommandOutputOptions {
	env?: Readonly<Record<string, string>>;
	args?: readonly string[];
	preferLocal?: boolean;
	nodeModulesPaths?: readonly string[];
}

export interface ProjectCommandResult {
	exitCode: number;
	signal?: NodeJS.Signals;
}

export function shouldRelayProjectCommandSignal(
	signal: NodeJS.Signals,
	platform: NodeJS.Platform = process.platform
): boolean {
	return platform !== "win32" || signal !== "SIGINT";
}

export function normalizeProjectCommandExit(
	exitCode: number | null | undefined,
	observedSignal: string | undefined,
	forwardedSignal?: NodeJS.Signals
): ProjectCommandResult {
	const signal =
		(observedSignal && observedSignal in constants.signals
			? (observedSignal as NodeJS.Signals)
			: undefined) ?? forwardedSignal;
	return {
		exitCode: exitCode ?? (signal ? 128 + (constants.signals[signal] ?? 1) : 1),
		...(signal ? { signal } : {}),
	};
}

export async function analyzeProject(
	cwd: string,
	options: ProjectPreparationOptions & { wranglerConfigPath?: string } = {}
): Promise<AutoConfigDetails | undefined> {
	const context = createAutoConfigContext(options);
	try {
		const details = await getDetailsForAutoConfig({
			projectPath: cwd,
			target: "cf",
			context,
			wranglerConfigPath: options.wranglerConfigPath,
		});
		return withBuildOutputV1Compatibility(
			maybeApplyVinextCommandOverrides(details)
		);
	} catch (error) {
		if (error instanceof AutoConfigDetectionError) {
			options.onDetectionError?.(error);
			context.logger.debug("Autoconfig could not detect this project:", error);
			return;
		}
		throw error;
	}
}

// Autoconfig 0.13.0 accepts Vite plugin betas that emit Build Output v0.
// cf's v1 reader needs the RC, including for canonical framework commands.
function withBuildOutputV1Compatibility(
	details: AutoConfigDetails
): AutoConfigDetails {
	if (
		details.commandError ||
		details.env?.CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT !== "true"
	) {
		return details;
	}
	const manifest = (
		details.nodeModulesPaths ?? [join(details.projectPath, "node_modules")]
	)
		.map((directory) => join(directory, "@cloudflare/vite-plugin/package.json"))
		.find((path) => existsSync(path));
	if (!manifest) {
		return details;
	}
	const { version } = JSON.parse(readFileSync(manifest, "utf8")) as {
		version?: unknown;
	};
	if (
		typeof version !== "string" ||
		satisfies(version, ">=2.0.0-rc.0 <3", { includePrerelease: true })
	) {
		return details;
	}
	return {
		...details,
		commandError: {
			code: "vite-plugin-incompatible",
			message: `@cloudflare/vite-plugin@${version} is installed, but cf requires @cloudflare/vite-plugin >=2.0.0-rc.0 <3 to produce Build Output v1. Update to @cloudflare/vite-plugin@rc.`,
		},
	};
}

/**
 * Run framework autoconfig after detection, applying or dry-running setup
 * without building.
 */
export async function configureProject(
	details: AutoConfigDetails,
	options: ProjectPreparationOptions = {}
): Promise<AutoConfigSummary> {
	return runAutoConfig(details, {
		target: "cf",
		context: createAutoConfigContext({
			...options,
			env: details.env,
			nodeModulesPaths: details.nodeModulesPaths,
		}),
		dryRun: options.dryRun,
		runBuild: false,
	});
}

/**
 * Choose project setup before a build: an accepted Wrangler config conversion
 * takes precedence over framework setup. After either route is applied, the
 * returned details describe the configured project. In a dry run,
 * `setupNeeded` means a setup route was selected but not applied, so callers
 * must skip the build. Callers validate command availability after setup has
 * had a chance to install missing tools. Setup runs in `projectPath`, which may be
 * another directory than the current one; its messages name paths from the
 * current one, so the commands they suggest work there.
 */
export async function prepareProject(
	projectPath: string,
	{
		forDev = false,
		...options
	}: ProjectPreparationOptions & {
		forDev?: boolean;
	} = {}
): Promise<{
	details: AutoConfigDetails | undefined;
	configuration?: AutoConfigSummary;
	setupNeeded?: true;
}> {
	const cwd = process.cwd();
	// Some of autoconfig's framework steps still install packages and run commands in the
	// process's directory instead of the project's, so setup changes into the project for now
	const changesDirectory = resolve(projectPath) !== cwd;
	if (changesDirectory) {
		process.chdir(projectPath);
	}
	try {
		let details = await analyzeProject(projectPath, options);
		if (details && (!forDev || !details.configured)) {
			assertCfBuildSupported(details);
		}
		if (details?.configured) {
			return { details };
		}
		const context = createAutoConfigContext(options);
		const migrationRan = await maybeMigrateWranglerProject(
			projectPath,
			(text, confirmOptions) => context.dialogs.confirm(text, confirmOptions),
			options.output === "silent" ? "silent" : "stderr",
			options.dryRun,
			cwd
		);
		if (migrationRan) {
			if (options.dryRun) {
				return { details, setupNeeded: true };
			}
			details = await analyzeProject(projectPath, options);
			if (details && (!forDev || !details.configured)) {
				assertCfBuildSupported(details);
			}
			return { details };
		}

		if (!details) {
			return { details };
		}

		const configuration = await configureProject(details, options);
		if (options.dryRun) {
			return { details, configuration, setupNeeded: true };
		}

		// Setup can change which tools the project uses, so callers need the
		// details of the configured project rather than the pre-setup analysis.
		const configuredDetails =
			(await analyzeProject(projectPath, options)) ?? details;
		if (!forDev || !configuredDetails.configured) {
			assertCfBuildSupported(configuredDetails);
		}
		return { details: configuredDetails, configuration };
	} finally {
		if (changesDirectory) {
			process.chdir(cwd);
		}
	}
}

function projectCommandEnvironment(
	cwd: string,
	options: RunProjectCommandOptions
): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = {
		...process.env,
		...options.env,
		CLOUDFLARE_CF_AUTH: "true",
	};
	if (options.preferLocal) {
		const pathKey =
			process.platform === "win32"
				? (Object.keys(env).findLast((key) => key.toUpperCase() === "PATH") ??
					"PATH")
				: "PATH";
		const inheritedPath = env[pathKey];
		const localBins = (
			options.nodeModulesPaths ?? [join(cwd, "node_modules")]
		).map((directory) => join(directory, ".bin"));
		env[pathKey] = [
			...localBins,
			...(inheritedPath ? [inheritedPath] : []),
		].join(delimiter);
		if (process.platform === "win32") {
			// tinyexec merges process.env again; keep every PATH spelling in sync.
			for (const key of Object.keys(env)) {
				if (key.toUpperCase() === "PATH") {
					env[key] = env[pathKey];
				}
			}
		}
	}
	return env;
}

export async function runProjectCommand(
	command: string,
	cwd: string,
	options: RunProjectCommandOptions = {}
): Promise<ProjectCommandResult> {
	const output = options.output ?? "stderr";
	// Internal environment overrides are only listed when debugging delegation.
	const environmentOverrides = process.env.DEBUG
		? Object.entries(options.env ?? {})
		: [];
	const formattedEnv = environmentOverrides
		.map(([name, value]) => `  ${name}=${value}`)
		.join("\n");
	const environmentSuffix = formattedEnv
		? ` with environment override${environmentOverrides.length === 1 ? "" : "s"}:\n${formattedEnv}`
		: "";
	const formattedArgs = options.args
		?.map((arg) => JSON.stringify(arg))
		.join(" ");
	if (output !== "silent") {
		log.message(
			`Delegating to ${command}${formattedArgs ? ` ${formattedArgs}` : ""}${environmentSuffix}`
		);
	}
	const env = projectCommandEnvironment(cwd, options);
	// Match the environment tinyexec gives the child so both resolve the same npm.
	const [file, ...commandArgs] = resolveNpmLauncher(
		parseProjectCommand(command),
		cwd,
		env
	);
	const subprocess = x(file, [...commandArgs, ...(options.args ?? [])], {
		nodePath: false,
		nodeOptions: {
			cwd,
			env,
			// Launchers can start another tool process (for example, vp starts
			// Vite). Give the command a group so signals reach that tool too.
			detached: process.platform !== "win32",
			// Inherited stdin/stderr preserve console Ctrl+C on Windows even
			// with tinyexec's windowsHide default.
			stdio: [
				"inherit",
				output === "inherit"
					? "inherit"
					: output === "silent"
						? "ignore"
						: process.stderr,
				"inherit",
			],
		},
	});
	// Retain the five-second forced-shutdown fallback for framework commands.
	const controller = subprocess.process
		? createChildProcessController(subprocess.process, { processGroup: true })
		: undefined;
	let forwardedSignal: NodeJS.Signals | undefined;
	const relay = (signal: NodeJS.Signals) => () => {
		const repeated = forwardedSignal !== undefined;
		forwardedSignal ??= signal;
		// Windows broadcasts Ctrl+C to every process sharing the console.
		// Resending SIGINT would forcefully terminate the framework command
		// before its own Ctrl+C handler can finish graceful shutdown.
		if (shouldRelayProjectCommandSignal(signal)) {
			const childSignal = repeated ? "SIGKILL" : signal;
			if (controller) {
				controller.terminate(childSignal);
			} else {
				subprocess.kill(childSignal);
			}
		}
	};
	const onSigInt = relay("SIGINT");
	const onSigTerm = relay("SIGTERM");
	const onSigHup = relay("SIGHUP");
	const onExit = () => {
		// Parent exit cannot wait for the graceful-shutdown timer.
		try {
			if (controller) {
				controller.terminate("SIGKILL");
			} else {
				subprocess.kill("SIGKILL");
			}
		} catch {
			// Cleanup is best effort once the parent is already exiting.
		}
	};
	process.on("SIGINT", onSigInt);
	process.on("SIGTERM", onSigTerm);
	process.on("SIGHUP", onSigHup);
	process.on("exit", onExit);

	try {
		const result = await subprocess;
		return normalizeProjectCommandExit(
			result.exitCode,
			subprocess.process?.signalCode ?? undefined,
			forwardedSignal
		);
	} finally {
		// Keep signal/exit cleanup installed while descendants outlive the launcher.
		await controller?.waitForShutdown();
		process.off("SIGINT", onSigInt);
		process.off("SIGTERM", onSigTerm);
		process.off("SIGHUP", onSigHup);
		process.off("exit", onExit);
	}
}

function parseProjectCommand(command: string): [string, ...string[]] {
	const tokens = parseShell(command, (name) => `$${name}`).map((token) => {
		if (typeof token === "string") {
			return token;
		}
		if ("op" in token && token.op === "glob") {
			return token.pattern;
		}
		throw new Error(
			"Project commands cannot contain shell operators or comments."
		);
	});
	const [file, ...args] = tokens;
	if (!file) {
		throw new Error("Project command cannot be empty.");
	}
	return [file, ...args];
}

function createAutoConfigContext(
	commandOptions: RunProjectCommandOptions = {}
): AutoConfigContext {
	const output = commandOptions.output ?? "stderr";
	const info = output === "silent" ? () => {} : console.error;
	return {
		logger: {
			log: info,
			info,
			warn: console.error,
			debug: (...args) => {
				if (process.env.DEBUG && output !== "silent") {
					console.error(...args);
				}
			},
			error: console.error,
		},
		dialogs: {
			confirm: (text, options) =>
				confirm(text, {
					defaultValue: options?.defaultValue ?? true,
					fallbackValue:
						options?.fallbackValue ?? options?.defaultValue ?? true,
				}),
			prompt: (text, options) =>
				prompt(text, {
					initialValue: options?.defaultValue,
					fallbackValue: options?.defaultValue,
					fallbackError:
						"This command cannot be run in a non-interactive context",
					validate: options?.validate,
				}),
			select: (text, options) =>
				select(text, {
					choices: options.choices,
					defaultOption: options.defaultOption,
					fallbackError:
						"This command cannot be run in a non-interactive context",
				}),
		},
		runCommand: async (command, cwd, label) => {
			info(`${label} Running: ${command}`);
			const result = await runProjectCommand(command, cwd, {
				...commandOptions,
				preferLocal: true,
			});
			if (result.exitCode !== 0 || result.signal) {
				throw new CliExit(result.exitCode, { signal: result.signal });
			}
		},
		isNonInteractiveOrCI,
	};
}
