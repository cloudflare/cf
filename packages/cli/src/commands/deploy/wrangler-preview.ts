import { existsSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import {
	basename,
	dirname,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
} from "node:path";
import { readConfig } from "@cloudflare/workers-utils/config";
import { getEnvPaths, loadEnv } from "@cloudflare/workers-utils/local-env";
import { quote } from "shell-quote";
import { runProjectCommand } from "../../lib/autoconfig.js";
import { CliExit } from "../../lib/cli-exit.js";
import { findCloudflareConfig } from "../../lib/project-settings.js";
import { log } from "../../lib/ui/log.js";
import { findWranglerConfig } from "../../lib/wrangler-migration.js";
import type { DeployArgs } from "./index.js";

export async function previewWranglerProject(
	command: "deploy" | "triggers deploy",
	args: Partial<DeployArgs>
): Promise<boolean> {
	const cwd = process.cwd();
	if (!args["dry-run"] || args.prebuilt || findCloudflareConfig(cwd)) {
		return false;
	}
	const configPath = await findWranglerConfig(cwd);
	if (!configPath) {
		return false;
	}
	const option = (
		[
			"worker",
			"mode",
			"tag",
			"message",
			"secrets-file",
			"dispatch-namespace",
			"containers-rollout",
			"force",
			"local",
			"temporary-account",
		] as const
	).find((name) => args[name] !== false && args[name] !== undefined);
	const unsupported =
		args.directory !== undefined
			? "a static assets directory"
			: option
				? `--${option}`
				: args.provision === false
					? "--no-provision"
					: undefined;
	if (unsupported) {
		throw new Error(
			`Cannot preview ${basename(configPath)} with ${unsupported}. Omit it to preview the current Wrangler project, or run cf migrate first.`
		);
	}
	const wrangler = join(cwd, "node_modules", "wrangler", "bin", "wrangler.js");
	if (!existsSync(wrangler)) {
		throw new Error(
			`Previewing ${basename(configPath)} requires Wrangler in this project's node_modules. Install Wrangler in the project and retry; cf did not install anything.`
		);
	}
	const environment =
		process.env.CLOUDFLARE_ENV ?? (await loadEnv(cwd)).values.CLOUDFLARE_ENV;
	const config = readConfig(
		{ config: configPath, env: environment },
		{ logger: log, hideWarnings: true }
	);
	const wranglerArgs =
		command === "deploy"
			? ["deploy", ...(config.main ? [config.main] : []), "--no-autoconfig"]
			: ["triggers", "deploy"];
	if (environment) {
		wranglerArgs.push("--env", environment);
	}
	for (const envPath of getEnvPaths(cwd, environment || undefined).filter(
		existsSync
	)) {
		wranglerArgs.push("--env-file", envPath);
	}
	if (command === "deploy") {
		const externalBuild = [
			config.build.command && "a custom build.command",
			config.containers?.length && "Containers",
			config.site && "Workers Sites",
			config.main?.endsWith(".py") && "a Python Worker",
			config.unsafe.capnp && "an unsafe.capnp schema",
		].find(Boolean);
		if (externalBuild) {
			throw new Error(
				`This project uses ${externalBuild}, which cf cannot build read-only. Run wrangler deploy --dry-run directly if you want Wrangler to execute the build.`
			);
		}
		const resolvePackage = createRequire(configPath).resolve;
		for (const [name, target] of Object.entries(config.alias ?? {})) {
			const isPath = isAbsolute(target) || /^\.{1,2}(?:[/\\]|$)/.test(target);
			try {
				const fromProject = isPath
					? resolve(dirname(configPath), target)
					: resolvePackage(target);
				wranglerArgs.push("--alias", `${name}:${fromProject}`);
			} catch (cause) {
				throw new Error(
					`Cannot resolve alias "${name}" to package "${target}" from ${basename(configPath)}. Check the alias target and the project's installed dependencies.`,
					{ cause }
				);
			}
		}
	}
	const tempRoot = await realpath(tmpdir());
	const fromProject = relative(await realpath(cwd), tempRoot);
	if (
		fromProject === "" ||
		(!fromProject.startsWith(`..${sep}`) &&
			fromProject !== ".." &&
			!isAbsolute(fromProject))
	) {
		throw new Error(
			"The temporary directory is inside this project. Set your system temporary directory outside the checkout and retry."
		);
	}
	const scratch = await mkdtemp(join(tempRoot, "cf-wrangler-preview-"));
	try {
		log.section(`Preview current Wrangler project (${basename(configPath)})`);
		const result = await runProjectCommand(quote([process.execPath]), scratch, {
			displayCommand: `wrangler ${command} --dry-run`,
			args: [
				"--disable-warning=SecurityWarning",
				"--permission",
				"--allow-fs-read=*",
				`--allow-fs-write=${scratch}`,
				"--allow-child-process",
				wrangler,
				...wranglerArgs,
				"--config",
				configPath,
				"--dry-run",
			],
			env: {
				CI: "true",
				HOME: scratch,
				USERPROFILE: scratch,
				XDG_CONFIG_HOME: scratch,
				XDG_CACHE_HOME: scratch,
				TMPDIR: scratch,
				TMP: scratch,
				TEMP: scratch,
				ESBUILD_WORKER_THREADS: "0",
				WRANGLER_HIDE_BANNER: "true",
				WRANGLER_SEND_METRICS: "false",
				WRANGLER_SEND_ERROR_REPORTS: "false",
				WRANGLER_NO_SKILLS_UPDATE_PROMPTS: "true",
				WRANGLER_LOG_PATH: join(scratch, "logs"),
				WRANGLER_CACHE_DIR: join(scratch, "cache"),
				WRANGLER_OUTPUT_FILE_PATH: join(scratch, "output.jsonl"),
			},
		});
		if (result.exitCode !== 0 || result.signal) {
			throw new CliExit(result.exitCode, { signal: result.signal });
		}
		if (command === "deploy" && config.migrations.length) {
			log.message(
				`Configured Durable Object migrations: ${JSON.stringify(config.migrations)}`
			);
		}
		if (command === "deploy" && config.assets?.run_worker_first !== undefined) {
			log.message(
				`assets.run_worker_first: ${JSON.stringify(config.assets.run_worker_first)}`
			);
		}
		return true;
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
}
