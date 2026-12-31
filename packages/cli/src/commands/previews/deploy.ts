import {
	ApplicationsService,
	configureOpenAPIForContainerPull,
	initContainersSharedContext,
} from "@cloudflare/containers-shared";
import {
	assertPreviewBuildOutputRootConfig,
	getBranchName,
	initDeployHelpersContext,
	previewBuildOutput,
} from "@cloudflare/deploy-helpers";
import {
	getCloudflareApiBaseUrl,
	writeOutput,
} from "@cloudflare/workers-utils";
import { resolveBuildOutputAuth } from "../../lib/build-output-auth.js";
import { withBuildOutputDotEnv } from "../../lib/build-output-dotenv.js";
import { BuildOutputConfigError } from "../../lib/build-output-error.js";
import {
	applyCIWorkerNameOverride,
	buildOutputWorkerOption,
	parseWorkerConfig,
	resolveBuildOutputSettings,
	selectBuildOutputWorker,
	validateBuildOutputMode,
} from "../../lib/build-output.js";
import { createDeployContext } from "../../lib/deploy-context.js";
import { assembleBuildResult } from "../../lib/deploy-input.js";
import { formatOutput } from "../../lib/output.js";
import { terminalStatus } from "../../lib/terminal-status.js";
import { runBuild } from "../build/index.js";
import {
	createContainerDeployConfig,
	isLiveContainerExport,
} from "../deploy/containers.js";
import { previewSecretsFileDescription } from "../deploy/secrets-file-description.js";
import {
	prepareStaticAssetsBuildOutput,
	staticAssetsDirectoryOption,
} from "../deploy/static-assets.js";
import { rethrowWorkerUploadError } from "../deploy/upload-error.js";
import { createPreviewContainerCallbacks } from "./containers.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { BuildOutput } from "@cloudflare/build-output-utils";
import type { PreviewResult } from "@cloudflare/deploy-helpers";
import type { Argv, CommandModule } from "yargs";
import { commandOptions } from "#lib/file-options.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.positional("directory", staticAssetsDirectoryOption),
		{
			"preview-name": {
				type: "string",
				description:
					"Preview name. Defaults to the current CI or Git branch; required if no branch is available.",
			},
			prebuilt: {
				type: "boolean",
				description:
					"Use existing Preview Build Output Specification files without building",
				default: false,
			},
			worker: buildOutputWorkerOption,
			"secrets-file": {
				type: "string",
				description: previewSecretsFileDescription,
				requiresArg: true,
				allowFile: false,
			},
		}
	);
}

type PreviewDeployArgs = InferArgs<typeof builder>;

export function createPreviewDeployOutput(result: PreviewResult) {
	return {
		type: "preview",
		version: 1,
		preview_id: result.preview.id,
		preview_name: result.preview.name,
		preview_slug: result.preview.slug,
		preview_urls: result.preview.urls,
		deployment_id: result.deployment.id,
		deployment_urls: result.deployment.urls,
	} as const;
}

export async function runPreviewDeploy(
	argv: PreviewDeployArgs
): Promise<PreviewResult> {
	const explicitPreviewName = argv["preview-name"];
	const previewName = explicitPreviewName ?? getBranchName();
	// deploy-helpers checks Workers CI, GitHub, and GitLab before falling back to Git.
	// TODO(cloudflare/cf#329): Return undefined for detached checkouts without a CI branch.
	if (!previewName || (!explicitPreviewName && previewName === "HEAD")) {
		throw new Error(
			"We couldn't determine a Preview name from CI or Git. The name is optional when a branch is available. Otherwise, run:\n\n  cf previews deploy --preview-name PREVIEW_NAME"
		);
	}

	const preparedStaticAssets = await prepareStaticAssetsBuildOutput(argv, {
		isPreview: true,
	});
	if (!argv.prebuilt && !preparedStaticAssets) {
		await runBuild(
			argv.mode,
			{ output: argv.quiet ? "silent" : "stderr", worker: argv.worker },
			{ isPreview: true }
		);
	}

	terminalStatus.report({ state: "working", message: "Reading build output" });
	return withBuildOutputDotEnv((output) =>
		deployPreviewBuildOutput(argv, previewName, output)
	);
}

async function deployPreviewBuildOutput(
	argv: PreviewDeployArgs,
	previewName: string,
	output: BuildOutput
): Promise<PreviewResult> {
	assertPreviewBuildOutputRootConfig(output.rootConfig);
	validateBuildOutputMode(argv.mode, output.rootConfig.buildContext.mode);
	const { complianceRegion } = resolveBuildOutputSettings(
		output.rootConfig.settings,
		argv["temporary-account"]
	);
	const { worker } = applyCIWorkerNameOverride(
		selectBuildOutputWorker(output.workers, argv.worker)
	);
	const { wranglerConfig, builtConfig } = parseWorkerConfig(
		worker,
		output.rootConfig
	);

	terminalStatus.report({ state: "working", message: "Resolving account" });
	const { authToken, accountId } = await resolveBuildOutputAuth({
		accountId: output.rootConfig.settings?.accountId,
		complianceRegion,
		isPreview: true,
	});
	const deployContext = createDeployContext(authToken);
	// TODO(cloudflare/cf#330): Let previewBuildOutput() return without printing.
	// Until then, hide its summary so this command prints one clean JSON result.
	initDeployHelpersContext({
		...deployContext,
		logger: {
			...deployContext.logger,
			log: () => {},
			info: () => {},
		},
	});
	initContainersSharedContext({
		logger: {
			...deployContext.logger,
			debug: () => {},
			debugWithSanitization: () => {},
			log: () => {},
			info: () => {},
		},
		fetchResult: deployContext.fetchResult,
		fetchPagedListResult: deployContext.fetchPagedListResult,
	});
	const liveContainerNames = new Set(
		Object.values(builtConfig.exports ?? {})
			.filter(isLiveContainerExport)
			.map(({ container }) => container)
	);
	const liveContainers =
		output.containers?.filter(({ config }) =>
			liveContainerNames.has(config.name)
		) ?? [];
	const containerDeployConfig = createContainerDeployConfig(
		liveContainers,
		wranglerConfig,
		{ accountId }
	);
	const previewContainers = containerDeployConfig.source;
	// Wrangler skips these apps during Preview normalization, which can report
	// success without preparing their named images. Reject before uploading.
	// https://github.com/cloudflare/workers-sdk/blob/b37c5df9b23fd2c06116d54bbeaf8da65014847c/packages/wrangler/src/containers/config.ts#L94-L100
	if (
		previewContainers?.some(
			(container) => container.scheduling_policy === "durable_object"
		)
	) {
		throw new BuildOutputConfigError(
			`Preview deployments do not support Durable Object-managed Containers (schedulingPolicy: "durable-object").`
		);
	}
	if (previewContainers && previewContainers.length > 0) {
		configureOpenAPIForContainerPull(
			accountId,
			authToken,
			getCloudflareApiBaseUrl(wranglerConfig)
		);
	}

	// A delegated build tool may have replaced cf's status with its own.
	terminalStatus.report({ state: "working", message: "Deploying Preview" });
	const result = await previewBuildOutput(
		accountId,
		{ name: previewName, json: true, secretsFile: argv["secrets-file"] },
		{
			workerConfig: builtConfig,
			rootConfig: output.rootConfig,
			containers: liveContainers
				.filter(({ config }) =>
					previewContainers?.some(({ name }) => name === config.name)
				)
				.map(({ config }) => config),
			buildResult: worker.bundleDir
				? assembleBuildResult(worker, builtConfig, output.root, {
						includeSourceMaps: !argv["temporary-account"],
					})
				: undefined,
			assets: worker.assetsDir ? { directory: worker.assetsDir } : undefined,
		},
		{
			deployCommand: "cf deploy",
			previewCommand: "cf previews deploy",
			...createPreviewContainerCallbacks(containerDeployConfig),
			verifyContainersScope: async () => {
				await ApplicationsService.listApplications();
			},
		}
	).catch(rethrowWorkerUploadError);
	writeOutput({
		...createPreviewDeployOutput(result),
		worker_name: builtConfig.name ?? null,
	});
	return result;
}

const command: CommandModule<CommonYargsOptions, PreviewDeployArgs> = {
	command: "deploy [directory]",
	describe: "Deploy a Worker Preview",
	builder,
	handler: async (argv) => {
		if (argv.local) {
			throw new Error("--local is not supported by cf previews deploy.");
		}
		const result = await terminalStatus.track(
			{
				working: "Deploying Preview",
				done: "Preview deployed",
				failed: "Preview deploy failed",
			},
			() => runPreviewDeploy(argv)
		);
		formatOutput(createPreviewDeployOutput(result), { quiet: argv.quiet });
	},
};

export default command;
