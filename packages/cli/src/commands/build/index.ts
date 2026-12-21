import { randomUUID } from "node:crypto";
import { rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { assertProjectCommandsAvailable } from "@cloudflare/autoconfig";
import {
	BUILD_OUTPUT_ROOT,
	BuildOutputError,
	cleanBuildOutputDir,
	readBuildOutput,
} from "@cloudflare/build-output-utils";
import { prepareProject, runProjectCommand } from "../../lib/autoconfig.js";
import {
	parseWorkerConfig,
	selectBuildOutputWorker,
} from "../../lib/build-output.js";
import { CliExit } from "../../lib/cli-exit.js";
import { log } from "../../lib/ui/log.js";
import {
	assertStaticSiteCommandSupported,
	isAssetsOnlyProject,
	writeStaticAssetsBuildOutput,
} from "../deploy/static-assets.js";
import { resolveProjectImpl } from "../dev/impl.js";
import { spawnImpl } from "../dev/spawn.js";
import type { ProjectPreparationOptions } from "../../lib/autoconfig.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { DiscoveredImpl } from "../dev/discover.js";
import type { Argv, CommandModule } from "yargs";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs;
}

type BuildArgs = InferArgs<typeof builder>;

interface RunBuildOptions extends ProjectPreparationOptions {
	// Validate the Worker the caller will consume, so an invalid default
	// Worker cannot block a workflow that selected another one.
	worker?: string;
}

export async function runBuild(
	mode?: string,
	{ worker: selectedWorker, dryRun = false, ...options }: RunBuildOptions = {},
	ctx: { isPreview?: boolean } = {}
): Promise<"built" | "setup-needed"> {
	const output = options.output ?? "stderr";
	const cwd = process.cwd();
	const { details, configuration, setupNeeded } = await prepareProject(cwd, {
		...options,
		dryRun,
	});
	if (setupNeeded) {
		// A Wrangler config conversion or framework setup was dry-run, so the
		// configuration the build needs has not been written yet.
		return "setup-needed";
	}
	const isPreview = ctx.isPreview ?? false;
	if (details) {
		assertProjectCommandsAvailable(details);
		await assertStaticSiteCommandSupported(details, { isPreview, mode });
	}
	const buildCommand = configuration?.buildCommand ?? details?.buildCommand;
	const env: Record<string, string> = {
		...details?.env,
		...(ctx.isPreview ? { CLOUDFLARE_PREVIEW_BUILD: "true" } : {}),
	};

	if (buildCommand && mode && !details?.framework?.supportsMode) {
		throw new Error(
			`The detected command \`${buildCommand}\` does not currently support \`--mode\`.`
		);
	}

	let staticAssetsDirectory: string | undefined;
	let previousBuildOutput: string | undefined;
	if (
		details?.staticSite &&
		details.outputDir &&
		(details.staticSite.buildCommand ||
			(await isAssetsOnlyProject(cwd, { isPreview, mode })))
	) {
		staticAssetsDirectory = details.outputDir;
		// Move previous output aside so output found after the command can only
		// have come from this build, while a failed build can still restore it.
		previousBuildOutput = await moveBuildOutputAside(cwd);
	}

	try {
		if (output !== "silent") {
			log.section("Build");
		}

		const buildArgs = mode ? ["--mode", mode] : [];
		let result: { exitCode: number; signal?: NodeJS.Signals };
		if (buildCommand) {
			result = await runProjectCommand(buildCommand, cwd, {
				...options,
				preferLocal: true,
				nodeModulesPaths: details?.nodeModulesPaths,
				env,
				args: buildArgs,
			});
		} else {
			const picked = resolveProjectImpl(cwd, details?.nodeModulesPaths);
			if (output !== "silent") {
				log.message(`Delegating to ${formatImplName(picked)}`);
			}
			result = await spawnImpl(picked, "build", buildArgs, {
				...options,
				env,
			});
		}

		if (result.exitCode !== 0 || result.signal) {
			throw new CliExit(result.exitCode, { signal: result.signal });
		}

		// A static site's build writes plain files, which cf deploys as an assets-only Worker.
		// Build Output written by the current delegate takes priority over those plain files.
		let buildOutput;
		if (staticAssetsDirectory !== undefined) {
			buildOutput = await readBuildOutput(cwd).catch((error: unknown) => {
				if (error instanceof BuildOutputError && error.code === "not-found") {
					return undefined;
				}
				throw error;
			});
			if (buildOutput === undefined) {
				await writeStaticAssetsBuildOutput(staticAssetsDirectory, {
					isPreview,
					mode,
					quiet: output === "silent",
				});
			}
		}

		const { workers, rootConfig } =
			buildOutput ??
			(await readBuildOutput(cwd).catch((error: unknown) => {
				if (
					env.CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT === "true" &&
					error instanceof BuildOutputError &&
					error.code === "not-found"
				) {
					error.message +=
						"\nCheck that your Vite config includes cloudflare() from @cloudflare/vite-plugin.";
				}
				throw error;
			}));
		parseWorkerConfig(
			selectBuildOutputWorker(workers, selectedWorker),
			rootConfig
		);
	} catch (error) {
		if (previousBuildOutput !== undefined) {
			await cleanBuildOutputDir(cwd);
			await rename(previousBuildOutput, resolve(cwd, BUILD_OUTPUT_ROOT));
		}
		throw error;
	}

	if (previousBuildOutput !== undefined) {
		await rm(previousBuildOutput, { recursive: true, force: true });
	}
	if (output !== "silent") {
		log.success("Build complete");
	}
	return "built";
}

async function moveBuildOutputAside(root: string): Promise<string | undefined> {
	const outputDirectory = resolve(root, BUILD_OUTPUT_ROOT);
	const backupDirectory = `${outputDirectory}.backup-${randomUUID()}`;
	try {
		await rename(outputDirectory, backupDirectory);
		return backupDirectory;
	} catch (error) {
		if (isNodeError(error) && error.code === "ENOENT") {
			return undefined;
		}
		throw error;
	}
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}

function formatImplName(discovered: DiscoveredImpl): string {
	switch (discovered.impl.pkg) {
		case "wrangler":
			return "Wrangler";
		default:
			return discovered.impl.pkg;
	}
}

const buildCommand: CommandModule<CommonYargsOptions, BuildArgs> = {
	command: "build",
	describe: "Build a project for Cloudflare",

	builder,

	handler: async (argv): Promise<void> => {
		await runBuild(argv.mode);
	},
};

export default buildCommand;
