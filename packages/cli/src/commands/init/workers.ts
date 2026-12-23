import { readdir, stat } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import {
	DEFAULT_COMPAT_DATE,
	toValidWorkerName,
} from "@cloudflare/workers-utils";
import { CliExit } from "../../index.js";
import { prepareProject, runProjectCommand } from "../../lib/autoconfig.js";
import { isEphemeralExecRun } from "../../lib/delegate.js";
import { prompt, select } from "../../lib/dialog.js";
import { withProgress } from "../../lib/progress.js";
import { CLOUDFLARE_CONFIG_FILENAME } from "../../lib/project-settings.js";
import { theme } from "../../lib/ui/index.js";
import { GUIDE_WIDTH, log } from "../../lib/ui/log.js";
import { VERSION } from "../../version.js";
import { renderWorkerTemplate, writeWorkerFiles } from "./template.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { Argv } from "yargs";
import { commandOptions } from "#lib/file-options.js";

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;

export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

const IGNORED_DIRECTORY_ENTRIES = new Set([".git"]);

export function initBuilder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.positional("directory", {
			type: "string",
			describe:
				"Directory to initialize; created when missing. Use . for the current directory. If omitted, defaults to the Worker name with --from-worker; otherwise prompts.",
		}),
		{
			"from-worker": {
				type: "string",
				requiresArg: true,
				describe: "Download an existing Worker by name without deploying",
				coerce: (name: string | string[]) => {
					if (
						typeof name !== "string" ||
						!/^[A-Za-z0-9_-]{1,255}$/.test(name)
					) {
						throw new Error(
							"--from-worker requires one Worker name of up to 255 letters, digits, dashes, and underscores."
						);
					}
					return name;
				},
			},
			install: {
				type: "boolean",
				default: true,
				describe:
					"Install dependencies after creating a new project (use --no-install to skip)",
			},
			"package-manager": {
				type: "string",
				choices: PACKAGE_MANAGERS,
				describe:
					"Package manager for a new project (prompts when interactive)",
			},
		}
	);
}

export type InitArgs = InferArgs<typeof initBuilder>;

export interface InitWorkersOptions {
	directory?: string;
	fromWorker?: string;
	install: boolean;
	packageManager?: PackageManager;
	mode?: string;
}

type TargetState = "missing" | "empty" | "not-empty";

interface NextStep {
	command: string;
	description?: string;
}

export async function initWorkers(options: InitWorkersOptions): Promise<void> {
	if (
		options.directory === undefined &&
		options.fromWorker !== undefined &&
		process.platform === "win32" &&
		/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(options.fromWorker)
	) {
		throw new Error(
			`Cannot use Worker name "${options.fromWorker}" as a directory name on Windows. Pass an explicit directory.`
		);
	}
	const target = resolve(
		options.directory ?? options.fromWorker ?? (await promptForDirectory())
	);
	const state = await inspectTarget(target);
	if (state === "not-empty") {
		if (options.fromWorker !== undefined) {
			throw new Error(
				`Cannot download a Worker into ${describeTarget(target)} because it is not empty. Pass an empty or new directory.`
			);
		}
		await setUpExistingProject(target, options);
		return;
	}
	await createWorkerProject(target, options);
}

async function promptForDirectory(): Promise<string> {
	const answer = await prompt("Which directory do you want to initialize?", {
		defaultValue: ".",
		placeholder: ". (the current directory)",
		onNonInteractive: () => {
			throw new Error(
				`Pass the directory to initialize, for example ${theme.code("cf init my-worker")}, or ${theme.code("cf init .")} for the current directory.`
			);
		},
	});
	return answer.trim() || ".";
}

export function toInitWorkersOptions(argv: {
	directory?: string;
	fromWorker?: string;
	install?: boolean;
	packageManager?: string;
	mode?: string;
}): InitWorkersOptions {
	return {
		directory: argv.directory,
		fromWorker: argv.fromWorker,
		install: argv.install ?? true,
		packageManager: parsePackageManager(argv.packageManager),
		mode: argv.mode,
	};
}

export function detectPackageManager(
	userAgent = process.env.npm_config_user_agent
): PackageManager | undefined {
	return parsePackageManager(userAgent?.split("/", 1)[0]);
}

function parsePackageManager(
	value: string | undefined
): PackageManager | undefined {
	return PACKAGE_MANAGERS.find((packageManager) => packageManager === value);
}

async function inspectTarget(target: string): Promise<TargetState> {
	let isDirectory: boolean;
	try {
		isDirectory = (await stat(target)).isDirectory();
	} catch (error) {
		if (isNodeError(error) && error.code === "ENOENT") {
			return "missing";
		}
		throw error;
	}
	if (!isDirectory) {
		throw new Error(
			`Cannot initialize ${describeTarget(target)} because it is not a directory.`
		);
	}
	const entries = await readdir(target);
	return entries.every((entry) => IGNORED_DIRECTORY_ENTRIES.has(entry))
		? "empty"
		: "not-empty";
}

async function createWorkerProject(
	target: string,
	options: InitWorkersOptions
): Promise<void> {
	const { fromWorker } = options;
	log.info(
		fromWorker === undefined
			? `Creating a new Worker in ${theme.bold(target)}`
			: `Downloading the ${theme.bold(fromWorker)} Worker into ${theme.bold(target)}`
	);
	const packageManager = await resolvePackageManager(options);
	const name = toValidWorkerName(
		basename(target).toLowerCase().replace(/\s+/g, "-")
	).replace(/-+$/, "");
	const files = renderWorkerTemplate({
		name,
		compatibilityDate: DEFAULT_COMPAT_DATE,
		cfVersion: VERSION,
		packageManager,
		downloaded: fromWorker !== undefined,
	});

	if (fromWorker !== undefined) {
		const { scaffoldDownloadedWorker } = await import("./download.js");
		await scaffoldDownloadedWorker(fromWorker, target, files, options.mode);
		log.success(
			`Downloaded the ${theme.bold(fromWorker)} Worker into ${describeTarget(target)}`
		);
	} else {
		await writeWorkerFiles(target, files);
		log.success(
			`Created the ${theme.bold(name)} Worker in ${describeTarget(target)}`
		);
		log.info(
			`${theme.code(CLOUDFLARE_CONFIG_FILENAME)} enables logs, Issues and traces (5% sampling). Usage may incur charges.`
		);
	}

	if (options.install) {
		const installCommand = `${packageManager} install`;
		const result = await runProjectCommand(installCommand, target);
		if (result.exitCode !== 0 || result.signal) {
			log.error(
				`Dependency installation failed. Run ${theme.code(installCommand)} in ${describeTarget(target)} to try again.`
			);
			throw new CliExit(result.exitCode, { signal: result.signal });
		}
		// Loading cloudflare.config.ts resolves `cf/config` from the project,
		// so types can only be generated once dependencies are installed.
		await generateProjectTypes(target, options.mode);
	}

	logNextSteps(target, [
		...(options.install
			? []
			: [
					{
						command: `${packageManager} install`,
						description: "Install dependencies",
					},
				]),
		...projectSteps({
			command: `${packageManager} run check`,
			description: "Check formatting, lint and types",
		}),
	]);
}

async function generateProjectTypes(
	target: string,
	mode: string | undefined
): Promise<void> {
	try {
		// Imported lazily: runtime type generation loads Miniflare.
		const { generateWorkerTypes } =
			await import("../workers/types/generate.js");
		const outputPath = await withProgress("Generating types", () =>
			generateWorkerTypes({
				configPath: join(target, CLOUDFLARE_CONFIG_FILENAME),
				mode,
				includeRuntime: true,
			})
		);
		log.success(`Generated types in ${describeTarget(outputPath)}`);
	} catch (error) {
		// The project is usable without types, and `cf dev` regenerates them.
		const reason = error instanceof Error ? error.message : String(error);
		log.warn(
			`Could not generate types: ${reason}\nRun ${theme.code(`${cfInvocation()} workers types`)} in ${describeTarget(target)} to try again.`
		);
	}
}

async function resolvePackageManager(
	options: InitWorkersOptions
): Promise<PackageManager> {
	if (options.packageManager) {
		return options.packageManager;
	}
	const detected = detectPackageManager() ?? "npm";
	if (!options.install) {
		return detected;
	}
	return select("Which package manager do you want to use?", {
		choices: PACKAGE_MANAGERS.map((packageManager) => ({
			title: packageManager,
			value: packageManager,
		})),
		defaultOption: PACKAGE_MANAGERS.indexOf(detected),
		onNonInteractive: () => detected,
	});
}

async function setUpExistingProject(
	target: string,
	options: InitWorkersOptions
): Promise<void> {
	const description = describeTarget(target);
	log.info(`Setting up the existing project in ${theme.bold(target)}`);
	if (!options.install || options.packageManager) {
		log.warn(
			`${theme.code("--no-install")} and ${theme.code("--package-manager")} only apply when creating a new project. Setting up an existing project uses its own package manager.`
		);
	}

	// The same setup cf dev and cf build run, which offers to migrate a Wrangler config first
	const setUp = await prepareProject(target);

	if (!setUp.details) {
		throw new Error(
			`cf could not detect a project to set up in ${description}, and the directory is not empty.\n` +
				`Run ${theme.code("cf init")} in an empty directory, or pass a new directory name (for example, ${theme.code("cf init my-worker")}).`
		);
	}
	// A migration reports its own result, and an already configured project is left as it is
	if (setUp.configuration) {
		log.success(`Set up ${description} for Cloudflare.`);
	}
	logNextSteps(target, projectSteps());
}

function cfInvocation(): string {
	return isEphemeralExecRun() ? "npx cf" : "cf";
}

function projectSteps(...beforeDeploy: NextStep[]): NextStep[] {
	const cf = cfInvocation();
	return [
		{
			command: `${cf} dev`,
			description: "Start a local development server",
		},
		...beforeDeploy,
		{ command: `${cf} deploy`, description: "Deploy to Cloudflare" },
	];
}

function logNextSteps(target: string, steps: NextStep[]): void {
	const allSteps: NextStep[] = [
		...changeDirectoryStep(target).map((command) => ({ command })),
		...steps,
	];
	const width = Math.max(
		...allSteps
			.filter((step) => step.description)
			.map((step) => step.command.length)
	);
	// The steps sit outside the guide, so copying one yields only the command.
	const indent = " ".repeat(GUIDE_WIDTH);
	const lines = allSteps.map(({ command, description }) =>
		description
			? `${indent}${theme.code(command)}${" ".repeat(width - command.length + 2)}${theme.muted(description)}`
			: `${indent}${theme.code(command)}`
	);
	log.end(theme.bold("Next steps"));
	process.stderr.write(`${lines.join("\n")}\n\n`);
}

function changeDirectoryStep(target: string): string[] {
	const relativePath = relative(process.cwd(), target);
	if (relativePath === "") {
		return [];
	}
	const path = isOutside(relativePath) ? target : relativePath;
	return [`cd ${/\s/.test(path) ? JSON.stringify(path) : path}`];
}

function describeTarget(target: string): string {
	const relativePath = relative(process.cwd(), target);
	if (relativePath === "") {
		return "the current directory";
	}
	return isOutside(relativePath) ? target : relativePath;
}

function isOutside(relativePath: string): boolean {
	return relativePath.startsWith("..") || isAbsolute(relativePath);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}
