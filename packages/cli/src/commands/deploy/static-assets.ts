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
	formatConfigIssues,
} from "../../lib/project-settings.js";
import { log } from "../../lib/ui/log.js";
import { VERSION } from "../../version.js";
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
		isPreview: context.isPreview,
		mode: argv.mode,
	});

	if (!argv.quiet) {
		log.section("Static assets");
		log.message(`Preparing an assets-only deployment from ${directory}`);
	}

	await cleanBuildOutputDir(root);
	await writeRootConfig({
		root,
		settings: projectConfig.settings,
		buildContext: { isPreview: context.isPreview, mode: argv.mode },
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
	let skippedByDefault = 0;
	await writeAssets({
		root,
		sourceDirectory,
		async filter(relativePath) {
			const included = await assetFilter(relativePath);
			if (!included && usesDefaultIgnorePatterns) {
				skippedByDefault++;
			}
			return included;
		},
		onSkip(relativePath) {
			skipped++;
			if (!argv.quiet && process.env.DEBUG) {
				log.message(
					`Skipped static asset path: ${JSON.stringify(relativePath)}`
				);
			}
		},
	});

	if (!argv.quiet) {
		if (skipped > 0) {
			const count = skippedByDefault || skipped;
			const summary = `Skipped ${count} static asset ${count === 1 ? "path" : "paths"}`;
			log.info(
				skippedByDefault > 0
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
	return true;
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

	const loaded = await loadAndParseConfig(configPath, {
		isPreview: context.isPreview,
		mode: context.mode,
	});
	if (!loaded.result.success) {
		throw new Error(
			`Invalid ${CLOUDFLARE_CONFIG_FILENAME}:\n${formatConfigIssues(loaded.result.error.issues)}`
		);
	}

	const { worker, containers } = loaded.result.data;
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
		settings: SettingsSchema.parse(loaded.result.data),
		worker: worker ?? createDefaultWorkerConfig(root),
	};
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
