import { statSync } from "node:fs";
import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { getScaffoldedAssetsIgnorePatterns } from "@cloudflare/autoconfig";
import {
	BUILD_OUTPUT_ROOT,
	cleanBuildOutputDir,
	writeAssets,
	writeRootConfig,
	writeWorkerConfig,
} from "@cloudflare/build-output-utils";
import {
	loadAndParseConfig,
	SettingsSchema,
	WorkerConfigSchema,
} from "@cloudflare/config";
import {
	createAssetsCopyFilter,
	DEFAULT_COMPAT_DATE,
	getWorkerNameFromProject,
} from "@cloudflare/workers-utils";
import { detect } from "package-manager-detector/detect";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	findCloudflareConfig,
} from "../../lib/project-settings.js";
import { terminalStatus } from "../../lib/terminal-status.js";
import { log } from "../../lib/ui/log.js";
import { VERSION } from "../../version.js";
import type { AutoConfigDetails } from "@cloudflare/autoconfig";
import type { ParsedSettings, ParsedWorkerConfig } from "@cloudflare/config";

interface StaticAssetsProjectConfig {
	settings: ParsedSettings | undefined;
	worker: ParsedWorkerConfig;
}

interface StaticAssetsCommandArgs {
	directory?: string;
	mode?: string;
	prebuilt?: boolean;
	quiet?: boolean;
	worker?: string;
}

interface StaticAssetsBuildContext {
	isPreview: boolean;
}

export const staticAssetsDirectoryOption = {
	type: "string",
	description:
		"Directory containing prebuilt static assets. Use only for assets-only projects; projects with server-side code require a delegated build.",
} as const;

/** Prepare assets-only Build Output when a deploy-like command receives a directory. */
export async function prepareStaticAssetsBuildOutput(
	argv: StaticAssetsCommandArgs,
	context: StaticAssetsBuildContext
): Promise<boolean> {
	const { directory } = argv;
	if (directory === undefined) {
		return false;
	}
	if (directory === "") {
		throw new Error("The static assets directory argument cannot be empty.");
	}
	if (argv.prebuilt) {
		throw new Error(
			"A static assets directory cannot be combined with --prebuilt. Pass either the source directory or --prebuilt Build Output."
		);
	}
	if (argv.worker) {
		throw new Error(
			"A static assets directory cannot be combined with --worker because the directory form creates a single assets-only Worker."
		);
	}

	await writeStaticAssetsBuildOutput(directory, {
		isPreview: context.isPreview,
		mode: argv.mode,
		quiet: argv.quiet,
	});
	return true;
}

/**
 * Shared by `cf deploy <dir>` and detected static-site builds, so both write the same
 * assets-only Build Output, with the Worker settings from `cloudflare.config.ts` if there is one.
 */
export async function writeStaticAssetsBuildOutput(
	directory: string,
	options: StaticAssetsBuildContext & { mode?: string; quiet?: boolean }
): Promise<void> {
	terminalStatus.report({
		state: "working",
		message: "Preparing static assets",
	});
	const root = await fsp.realpath(process.cwd());
	const sourceDirectory = await resolveSourceDirectory(root, directory);
	const buildOutputDirectory = path.resolve(root, BUILD_OUTPUT_ROOT);

	if (isWithin(buildOutputDirectory, sourceDirectory)) {
		throw new Error(
			`The static assets directory cannot be inside ${BUILD_OUTPUT_ROOT}, because that directory is replaced during deployment. Choose the original build directory instead.`
		);
	}
	if (
		sourceDirectory !== root &&
		isWithin(sourceDirectory, buildOutputDirectory)
	) {
		throw new Error(
			`The static assets directory cannot contain ${BUILD_OUTPUT_ROOT}. Choose the specific directory containing the built assets.`
		);
	}

	const projectConfig = await loadStaticAssetsProjectConfig(root, {
		isPreview: options.isPreview,
		mode: options.mode,
	});

	if (!options.quiet) {
		log.section("Static assets");
		log.message(`Preparing an assets-only deployment from ${directory}`);
	}

	await cleanBuildOutputDir(root);
	await writeRootConfig({
		root,
		settings: projectConfig.settings,
		buildContext: { isPreview: options.isPreview, mode: options.mode },
		producer: { name: "cf", version: VERSION },
	});
	await writeWorkerConfig({ root, config: projectConfig.worker });
	const packageManager = await detect({ cwd: sourceDirectory });
	const defaultIgnorePatterns = getScaffoldedAssetsIgnorePatterns(
		packageManager?.name
	);
	const usesDefaultIgnorePatterns =
		statSync(path.join(sourceDirectory, ".assetsignore"), {
			throwIfNoEntry: false,
		}) === undefined;
	const assetFilter = await createAssetsCopyFilter(
		sourceDirectory,
		defaultIgnorePatterns
	);
	let skipped = 0;
	await writeAssets({
		root,
		sourceDirectory,
		filter: assetFilter,
		onSkip(relativePath) {
			if (
				sourceDirectory === root &&
				relativePath === path.dirname(BUILD_OUTPUT_ROOT)
			) {
				return;
			}
			skipped++;
			if (!options.quiet && process.env.DEBUG) {
				log.message(
					`Skipped static asset path: ${JSON.stringify(relativePath)}`
				);
			}
		},
	});

	if (!options.quiet) {
		if (skipped > 0) {
			const summary = `Skipped ${skipped} static asset ${skipped === 1 ? "path" : "paths"}`;
			log.info(
				usesDefaultIgnorePatterns
					? [
							`${summary} due to the default \`.assetsignore\` rules:`,
							...defaultIgnorePatterns.map((pattern) => `  ${pattern}`),
							"Provide your own `.assetsignore` file to control what is uploaded.",
						].join("\n")
					: `${summary}.`
			);
		}
		log.success(`Build Output written to ${BUILD_OUTPUT_ROOT}`);
		log.message("");
	}
}

async function loadStaticAssetsProjectConfig(
	root: string,
	context: StaticAssetsBuildContext & { mode?: string }
): Promise<StaticAssetsProjectConfig> {
	const configPath = findCloudflareConfig(root);
	if (configPath === null) {
		return {
			settings: undefined,
			worker: createDefaultWorkerConfig(root),
		};
	}

	const { config } = await loadAndParseConfig(configPath, {
		isPreview: context.isPreview,
		mode: context.mode,
	});

	const { worker, containers } = config;
	if (worker?.entrypoint !== undefined) {
		throw new Error(
			`${CLOUDFLARE_CONFIG_FILENAME} configures a Worker entrypoint, so this is not an assets-only project. Omit the directory so cf can build and include its server-side code.`
		);
	}
	if (containers !== undefined && containers.length > 0) {
		throw new Error(
			`${CLOUDFLARE_CONFIG_FILENAME} configures Containers, so this is not an assets-only project. Omit the directory so cf can build and include its server-side code.`
		);
	}

	return {
		settings: SettingsSchema.parse(config),
		worker: worker ?? createDefaultWorkerConfig(root),
	};
}

/**
 * A project with a Worker entrypoint or Containers builds its own Build Output, so only an
 * assets-only project is deployed from its static files.
 */
export async function isAssetsOnlyProject(
	root: string,
	context: StaticAssetsBuildContext & { mode?: string }
): Promise<boolean> {
	const configPath = findCloudflareConfig(root);
	if (configPath === null) {
		return true;
	}
	const { config } = await loadAndParseConfig(configPath, {
		isPreview: context.isPreview,
		mode: context.mode,
	});
	const { worker, containers } = config;
	return (
		worker?.entrypoint === undefined &&
		(containers === undefined || containers.length === 0)
	);
}

export async function assertStaticSiteCommandSupported(
	details: AutoConfigDetails,
	context: StaticAssetsBuildContext & { mode?: string }
): Promise<void> {
	if (
		details.staticSite?.buildCommand &&
		!(await isAssetsOnlyProject(details.projectPath, context))
	) {
		const projects = details.framework?.name
			? `${details.framework.name} projects`
			: "these projects";
		throw new Error(
			`Your ${CLOUDFLARE_CONFIG_FILENAME} configures a Worker entrypoint or Containers, but cf can only run ${projects} as static sites. You can still use Wrangler to develop and deploy this project.`
		);
	}
}

function createDefaultWorkerConfig(root: string): ParsedWorkerConfig {
	return WorkerConfigSchema.parse({
		name: getWorkerNameFromProject(root),
		compatibilityDate: DEFAULT_COMPAT_DATE,
	});
}

async function resolveSourceDirectory(
	root: string,
	directory: string
): Promise<string> {
	const unresolvedDirectory = path.resolve(root, directory);
	let sourceDirectory: string;
	try {
		sourceDirectory = await fsp.realpath(unresolvedDirectory);
	} catch (error) {
		if (isNodeError(error) && error.code === "ENOENT") {
			throw new Error(`Static assets directory not found: ${directory}`, {
				cause: error,
			});
		}
		throw error;
	}

	if (!(await fsp.stat(sourceDirectory)).isDirectory()) {
		throw new Error(`Static assets path is not a directory: ${directory}`);
	}
	return sourceDirectory;
}

function isWithin(parent: string, candidate: string): boolean {
	const pathFromParent = path.relative(parent, candidate);
	return (
		pathFromParent === "" ||
		(!path.isAbsolute(pathFromParent) &&
			pathFromParent !== ".." &&
			!pathFromParent.startsWith(`..${path.sep}`))
	);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}
