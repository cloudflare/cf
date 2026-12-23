import { assertProjectCommandsAvailable } from "@cloudflare/autoconfig";
import {
	BuildOutputError,
	readBuildOutput,
} from "@cloudflare/build-output-utils";
import { prepareProject, runProjectCommand } from "../../lib/autoconfig.js";
import {
	parseWorkerConfig,
	selectBuildOutputWorker,
} from "../../lib/build-output.js";
import { CliExit } from "../../lib/cli-exit.js";
import { terminalStatus } from "../../lib/terminal-status.js";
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
	terminalStatus.report({ state: "working", message: "Detecting project" });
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

	if (output !== "silent") {
		log.section("Build");
	}
	terminalStatus.report({ state: "working", message: "Building" });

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

	// A static site's build writes plain files, which cf deploys as an assets-only Worker. A
	// project with server-side code, such as its own Worker, builds its Build Output itself.
	if (
		details?.staticSite &&
		details.outputDir &&
		(details.staticSite.buildCommand ||
			(await isAssetsOnlyProject(cwd, { isPreview, mode })))
	) {
		await writeStaticAssetsBuildOutput(details.outputDir, {
			isPreview,
			mode,
			quiet: output === "silent",
		});
	}

	terminalStatus.report({ state: "working", message: "Reading build output" });
	const { workers, rootConfig } = await readBuildOutput(cwd).catch(
		(error: unknown) => {
			if (
				env.CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT === "true" &&
				error instanceof BuildOutputError &&
				error.code === "not-found"
			) {
				error.message +=
					"\nCheck that your Vite config includes cloudflare() from @cloudflare/vite-plugin.";
			}
			throw error;
		}
	);
	parseWorkerConfig(
		selectBuildOutputWorker(workers, selectedWorker),
		rootConfig
	);
	if (output !== "silent") {
		log.success("Build complete");
	}
	return "built";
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
		await terminalStatus.track(
			{ working: "Building", done: "Build complete", failed: "Build failed" },
			() => runBuild(argv.mode)
		);
	},
};

export default buildCommand;
