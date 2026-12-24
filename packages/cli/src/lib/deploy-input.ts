import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BuildOutputConfigError } from "./build-output.js";
import type { SharedUploadArgs } from "../commands/deploy/shared.js";
import type {
	BuildOutputWorker,
	ResolvedOutputWorkerConfig,
} from "@cloudflare/build-output-utils";
import type { ModuleType } from "@cloudflare/config";
import type {
	ContainerDeployConfig,
	DeployProps,
	TriggerProps,
	VersionsUploadProps,
	WorkerBuildResult,
} from "@cloudflare/deploy-helpers";
import type {
	CfModule,
	CfModuleType,
	CfWorkerSourceMap,
	Config,
	Entry,
	Route,
	ValidatedAssetsOptions,
} from "@cloudflare/workers-utils";

type DeployUploadArgs = SharedUploadArgs & {
	provision?: boolean;
	force?: boolean;
	"dispatch-namespace"?: string;
	"containers-rollout"?: "immediate" | "gradual" | "none";
	"durable-objects-code-update-mode"?: "immediate" | "deferred";
	"durable-objects-code-update-max-delay"?: number;
};

const OUTPUT_TO_CF_MODULE_TYPE: Record<
	Exclude<ModuleType, "sourcemap">,
	CfModuleType
> = {
	esm: "esm",
	cjs: "commonjs",
	python: "python",
	"python-requirement": "python-requirement",
	wasm: "compiled-wasm",
	text: "text",
	data: "buffer",
	json: "text",
};

function createSharedProps(
	worker: BuildOutputWorker,
	config: Config,
	accountId: string | undefined,
	argv: SharedUploadArgs,
	containers: ContainerDeployConfig
) {
	const projectRoot = process.cwd();
	const entryFile = config.main ?? "";

	const entry: Entry = {
		file: entryFile,
		projectRoot,
		configPath: worker.configPath,
		format: "modules",
		moduleRoot: entryFile ? dirname(entryFile) : (worker.bundleDir ?? ""),
		exports: [],
	};

	return {
		entry,
		name: worker.config.name,
		compatibilityDate: config.compatibility_date,
		compatibilityFlags: config.compatibility_flags ?? [],
		assetsDir: resolveAssetsDir(worker, config),
		main: config.main ?? undefined,
		keepVars: config.keep_vars ?? false,
		dryRun: argv["dry-run"],
		env: undefined, // 'mode' is a build-time only concept now
		outfile: undefined,
		tag: argv.tag,
		message: argv.message,
		secretsFile: argv["secrets-file"],
		// Matches wrangler's default (`--experimental-auto-create`, default
		// true): when a draft binding needs a resource, create one named
		// `<worker>-<binding>` directly rather than prompting to connect an
		// existing resource. This skips the interactive select() picker (and
		// the resource-list API calls that back it), which suits cf's
		// non-interactive/agent emphasis.
		experimentalAutoCreate: true,
		accountId,
		sendMetrics: false,
		resourcesProvision: true,
		// cf never reads or writes the source Worker config, so we don't write
		// provisioned resource IDs back. deploy-helpers logs a note instead;
		// future deploys reuse the resources via inherited bindings.
		skipProvisioningConfigWriteback: true,
		skipLastDeployedFromApiCheck: false, // TODO(soon): delete when gone from deploy-workers
		containers,
		// The following are for features that will not be supported in cf:
		cliVars: {},
		isWorkersSite: false,
		useServiceEnvApiPath: false,
	} as const;
}

export function createDeployProps(
	worker: BuildOutputWorker,
	config: Config,
	accountId: string | undefined,
	argv: DeployUploadArgs,
	containers: ContainerDeployConfig
): DeployProps {
	return {
		...createSharedProps(worker, config, accountId, argv, containers),
		command: "deploy",
		resourcesProvision: argv.provision ?? true,
		containersRollout: argv["containers-rollout"],
		durableObjectsCodeUpdateStrategy:
			resolveDurableObjectsCodeUpdateStrategy(argv),
		triggers: config.triggers?.crons,
		routes: resolveRoutes(config),
		logpush: config.logpush,
		dispatchNamespace: argv["dispatch-namespace"],
		strict: !argv.force,
		strictModeAbortMessage:
			"Aborting the upload operation because of conflicts. Rerun with `cf deploy --force` to override and upload anyway.",
		legacyAssetPaths: undefined,
		oldAssetTtl: undefined,
	};
}

// Matches `cf workers deployments create`: omitted flags leave the API
// defaults in place, unlike Wrangler, which always sends a strategy.
function resolveDurableObjectsCodeUpdateStrategy(
	argv: DeployUploadArgs
): DeployProps["durableObjectsCodeUpdateStrategy"] {
	const mode = argv["durable-objects-code-update-mode"];
	if (mode === undefined) {
		return undefined;
	}
	const maxDelay = argv["durable-objects-code-update-max-delay"];
	return maxDelay === undefined ? { mode } : { mode, max_delay: maxDelay };
}

export function createVersionsUploadProps(
	worker: BuildOutputWorker,
	config: Config,
	accountId: string | undefined,
	argv: SharedUploadArgs & { "preview-alias"?: string; force?: boolean },
	containers: ContainerDeployConfig
): VersionsUploadProps {
	return {
		...createSharedProps(worker, config, accountId, argv, containers),
		command: "versions upload",
		strict: !argv.force,
		strictModeAbortMessage:
			"Aborting the upload operation because of conflicts. Rerun with `cf workers versions create --force` to override and upload anyway.",
		previewAlias: argv["preview-alias"],
	};
}

export function createTriggerProps(
	worker: BuildOutputWorker,
	config: Config,
	accountId: string | undefined,
	argv: { "dry-run": boolean }
): Omit<
	TriggerProps,
	| "queueCreateCommand"
	| "workersDevConfigFieldName"
	| "workersDevConfigAssignment"
	| "previewUrlsConfigFieldName"
	| "previewUrlsConfigAssignment"
> {
	return {
		config,
		accountId,
		scriptName: config.name ?? worker.config.name,
		crons: config.triggers?.crons,
		routes: resolveRoutes(config),
		firstDeploy: false,
		dryRun: argv["dry-run"],
		validated: false,
	};
}

function resolveRoutes(config: Config): Route[] {
	if (config.routes) {
		return config.routes;
	}
	if (config.route) {
		return [config.route];
	}
	return [];
}

function resolveAssetsDir(
	worker: BuildOutputWorker,
	config: Config
): ValidatedAssetsOptions | undefined {
	const directory = worker.assetsDir;
	if (!directory) {
		return undefined;
	}

	const hasUserWorker = Boolean(config.main);
	const runWorkerFirst = config.assets?.run_worker_first;

	if (!hasUserWorker && runWorkerFirst) {
		throw new BuildOutputConfigError(
			"assets.run_worker_first requires a Worker entrypoint, but no main module is configured."
		);
	}

	return {
		directory,
		binding: config.assets?.binding,
		// The reader only sets worker.assetsDir when the directory exists on disk.
		directoryExists: true,
	};
}

/**
 * Uploads to a temporary account pass `includeSourceMaps: false`. Source maps
 * often outweigh the code they map, so they push a Worker towards the upload
 * size limit, and their stack traces are rarely read before the account is
 * claimed. Deploying again after claiming uploads them.
 */
// TODO: possibly pull in shared code from workers-utils?
export function assembleBuildResult(
	worker: BuildOutputWorker,
	outputConfig: ResolvedOutputWorkerConfig,
	root: string,
	{ includeSourceMaps = true }: { includeSourceMaps?: boolean } = {}
): WorkerBuildResult {
	// Assets-only deploys have no manifest / bundle: deploy() creates a
	// synthetic Worker, so there are no modules to assemble. The package
	// guarantees a manifest implies a bundle/ directory, so checking both
	// here narrows worker to its `bundleDir: string` arm for the rest.
	if (!outputConfig.manifest || !worker.bundleDir) {
		return {
			modules: [],
			sourceMaps: undefined,
			dependencies: {},
			resolvedEntryPointPath: "",
			mainModuleName: "",
			bundleType: "esm",
			content: "",
		};
	}

	const { mainModule, modules } = outputConfig.manifest;
	validateModulePath(mainModule, worker.bundleDir);
	const resolvedEntryPointPath = join(worker.bundleDir, mainModule);

	if (!existsSync(resolvedEntryPointPath)) {
		throw new BuildOutputConfigError(
			`Main module not found: ${resolvedEntryPointPath}`
		);
	}

	const mainType = modules?.[mainModule]?.type ?? "esm";
	if (mainType === "sourcemap") {
		throw new BuildOutputConfigError(
			`Main module "${mainModule}" cannot be a sourcemap.`
		);
	}

	const content = readFileSync(resolvedEntryPointPath, "utf8");
	const bundleType = OUTPUT_TO_CF_MODULE_TYPE[mainType];
	const cfModules: CfModule[] = [];
	const sourceMaps: CfWorkerSourceMap[] = [];
	const dependencies: Record<string, { bytesInOutput: number }> = {};

	dependencies[resolvedEntryPointPath] = {
		bytesInOutput: statSync(resolvedEntryPointPath).size,
	};

	if (modules) {
		for (const [name, meta] of Object.entries(modules)) {
			if (name === mainModule) {
				continue;
			}

			validateModulePath(name, worker.bundleDir);
			const filePath = join(worker.bundleDir, name);

			if (meta.type === "sourcemap") {
				if (!includeSourceMaps) {
					continue;
				}
				if (!existsSync(filePath)) {
					throw new BuildOutputConfigError(`Module not found: ${filePath}`);
				}
				sourceMaps.push({
					name,
					content: normalizeSourceMapForUpload(
						readFileSync(filePath, "utf8"),
						filePath,
						root
					),
				});
				continue;
			}

			if (!existsSync(filePath)) {
				throw new BuildOutputConfigError(`Module not found: ${filePath}`);
			}

			const moduleContent =
				meta.type === "wasm" || meta.type === "data"
					? readFileSync(filePath)
					: readFileSync(filePath, "utf8");

			// Use the manifest key unchanged. The runtime normalises `./` in
			// JavaScript module names, but Python Workers use module names as file
			// paths without normalising them, so a `./python_modules/...` package
			// is not on `sys.path`.
			cfModules.push({
				name,
				filePath,
				content: moduleContent,
				type: OUTPUT_TO_CF_MODULE_TYPE[meta.type],
			});

			dependencies[filePath] = {
				bytesInOutput: statSync(filePath).size,
			};
		}
	}

	return {
		modules: cfModules,
		sourceMaps: sourceMaps.length > 0 ? sourceMaps : undefined,
		dependencies,
		resolvedEntryPointPath,
		mainModuleName: mainModule,
		bundleType,
		content,
	};
}

/**
 * Source map `sources` are relative to the map file, so a map in a Build Output
 * bundle refers to `../../../../../../src/index.ts`. The runtime shows `sources`
 * as-is in stack traces, so rewrite them relative to the project root.
 */
function normalizeSourceMapForUpload(
	content: string,
	mapPath: string,
	root: string
): string {
	let map: unknown;
	try {
		map = JSON.parse(content);
	} catch {
		return content;
	}
	if (
		typeof map !== "object" ||
		map === null ||
		!("sources" in map) ||
		!Array.isArray(map.sources)
	) {
		return content;
	}
	const { sourceRoot: rawSourceRoot, ...rest } = map as {
		sourceRoot?: unknown;
	};
	const sourceRoot = toFilePath(rawSourceRoot ?? "");
	if (sourceRoot === undefined) {
		return content;
	}

	const mapDirectory = dirname(mapPath);
	const sources = map.sources.map((source: unknown) => {
		const sourcePath = toFilePath(source);
		return sourcePath === undefined
			? source
			: relative(root, resolve(mapDirectory, sourceRoot, sourcePath))
					.split(sep)
					.join("/");
	});
	return JSON.stringify({ ...rest, sources });
}

// A scheme of two or more characters, so a Windows drive letter is not one, or
// a protocol-relative `//` URL.
const URL_PATTERN = /^(?:[a-z][a-z\d+.-]+:|\/\/)/i;

/**
 * A `file:` URL names a file like an absolute path does. Other URLs, such as
 * `webpack://` or `node:` sources, name something only their tool knows, so
 * they are left as they are.
 */
function toFilePath(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}
	if (!URL_PATTERN.test(value)) {
		return value;
	}
	if (!/^file:/i.test(value)) {
		return undefined;
	}
	try {
		return fileURLToPath(value);
	} catch {
		return undefined;
	}
}

function validateModulePath(name: string, bundlePath: string): void {
	const resolved = join(bundlePath, name);
	if (resolved !== bundlePath && !resolved.startsWith(bundlePath + sep)) {
		throw new BuildOutputConfigError(
			`Module path "${name}" escapes the bundle directory.`
		);
	}
}
