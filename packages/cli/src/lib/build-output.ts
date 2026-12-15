import path from "node:path";
import { convertToWranglerConfig } from "@cloudflare/config";
import { normalizeAndValidateConfig } from "@cloudflare/workers-utils";
import { toApiComplianceRegion } from "@cloudflare/workers-utils/compliance";
import { BuildOutputConfigError } from "./build-output-error.js";
import { getComplianceRegionFromEnv } from "./context.js";
import { getCloudflareDotEnvFile } from "./dotenv.js";
import { log } from "./ui/log.js";
import type { ComplianceRegion } from "./context.js";
import type {
	BuildOutputWorker,
	BuildOutputWorkers,
} from "@cloudflare/build-output-utils";
import type { ParsedBuildOutputRootConfig } from "@cloudflare/config";
import type { ContainerlessConfig } from "@cloudflare/deploy-helpers";
import type { Config, RawConfig } from "@cloudflare/workers-utils";

// Re-export so consumers/tests have a single import site for read/validate
// errors thrown by the Build Output Specification reader.
export { BuildOutputError } from "@cloudflare/build-output-utils";
export { BuildOutputConfigError } from "./build-output-error.js";

export interface ParsedWorkerConfig {
	wranglerConfig: ContainerlessConfig;
	builtConfig: BuildOutputWorker["config"];
}

export function validateBuildOutputMode(
	requestedMode: string | undefined,
	builtMode: string | undefined
): void {
	if (requestedMode === undefined) {
		return;
	}

	if (builtMode === undefined) {
		throw new BuildOutputConfigError(
			`The Build Output does not record which mode it was created with, but this command requested mode "${requestedMode}". Rebuild with "--mode ${requestedMode}" before deploying.`
		);
	}

	if (builtMode !== requestedMode) {
		throw new BuildOutputConfigError(
			`The Build Output was created with mode "${builtMode}", but this command requested mode "${requestedMode}". To use the existing Build Output, rerun with "--mode ${builtMode}". To deploy in ${requestedMode} mode, rebuild with "--mode ${requestedMode}" before deploying.`
		);
	}
}

type BuildOutputSettings = NonNullable<ParsedBuildOutputRootConfig["settings"]>;

interface SettingEnvVariable {
	name: string;
	description: string;
	/**
	 * The variable's value as the config file writes it (`fedramp-high`, not
	 * `fedramp_high`), if it is set.
	 */
	read: () => string | undefined;
	/** The form to suggest for the variable, when it differs from the config's. */
	toEnv?: (setting: string) => string;
}

// Typed by setting, so a new setting can't skip deciding on its variable.
const SETTING_ENV_VARIABLES: Record<
	keyof BuildOutputSettings,
	SettingEnvVariable
> = {
	accountId: {
		name: "CLOUDFLARE_ACCOUNT_ID",
		description: "account",
		read: () => process.env.CLOUDFLARE_ACCOUNT_ID || undefined,
	},
	complianceRegion: {
		name: "CLOUDFLARE_COMPLIANCE_REGION",
		description: "compliance region",
		read: () => {
			const region = getComplianceRegionFromEnv();
			return region === "fedramp_high" ? "fedramp-high" : region;
		},
		// TODO: Remove once workers-utils accepts `fedramp-high` in
		// CLOUDFLARE_COMPLIANCE_REGION, which today only takes `fedramp_high`.
		toEnv: (region) => (region === "fedramp-high" ? "fedramp_high" : region),
	},
};

/**
 * Build Output settings are the deployment target, so they can't be replaced.
 * A variable that sets one to a different value is rejected rather than
 * silently ignored, because either value may be the one the user meant.
 *
 * workers-utils reads `CLOUDFLARE_COMPLIANCE_REGION` again for every API URL
 * and throws if it differs from the config's `compliance_region`. Rejecting
 * conflicts here means it always agrees with the region returned.
 */
export function resolveBuildOutputSettings(
	settings: BuildOutputSettings | undefined,
	temporaryAccount: boolean
): { complianceRegion: ComplianceRegion } {
	if (settings?.accountId !== undefined && temporaryAccount) {
		throw new BuildOutputConfigError(
			`The Build Output targets account "${settings.accountId}", but \`--temporary-account\` was passed. To deploy to "${settings.accountId}", remove \`--temporary-account\`. To deploy to a temporary account, remove \`accountId\` from your config file, then rebuild.`
		);
	}

	for (const setting of Object.keys(
		SETTING_ENV_VARIABLES
	) as (keyof BuildOutputSettings)[]) {
		const recorded = settings?.[setting];
		if (recorded === undefined) {
			continue;
		}
		const variable = SETTING_ENV_VARIABLES[setting];
		const envSetting = variable.read();
		if (envSetting === undefined || envSetting === recorded) {
			continue;
		}
		const file = getCloudflareDotEnvFile(variable.name);
		const source = file ?? "your environment";
		const remedy = file === undefined ? "unset it" : `remove it from ${file}`;
		throw new BuildOutputConfigError(
			`The Build Output targets ${variable.description} "${recorded}", but \`${variable.name}\` is "${process.env[variable.name]}" in ${source}. To deploy to "${recorded}", ${remedy} or set it to "${variable.toEnv?.(recorded) ?? recorded}". To deploy to "${envSetting}", set \`${setting}\` to "${envSetting}" in your config file or remove it, then rebuild.`
		);
	}

	return {
		complianceRegion:
			toApiComplianceRegion(settings?.complianceRegion) ??
			getComplianceRegionFromEnv() ??
			"public",
	};
}

/** Selects a Build Output Worker for every workflow that consumes one. */
export const buildOutputWorkerOption = {
	type: "string",
	description:
		"Name of the Worker in the Build Output to use (defaults to the default Worker)",
	requiresArg: true,
	// Repeating a string option makes yargs yield an array.
	coerce: (value: string | string[]) => {
		if (Array.isArray(value)) {
			throw new Error("--worker can only be specified once.");
		}
		return value;
	},
} as const;

/**
 * Select a Build Output Worker by its configured name, or the default Worker
 * when no name is given.
 */
export function selectBuildOutputWorker(
	workers: BuildOutputWorkers,
	name: string | undefined
): BuildOutputWorker {
	if (name === undefined) {
		return workers.default;
	}

	const named = Object.values(workers).filter(
		(worker) => worker.config.name === name
	);
	if (named.length > 1) {
		throw new BuildOutputConfigError(
			`The Build Output contains more than one Worker named "${name}".`
		);
	}
	if (named[0] !== undefined) {
		return named[0];
	}

	const { default: defaultWorker, ...additionalWorkers } = workers;
	const available = [
		`${defaultWorker.config.name} (default)`,
		...Object.values(additionalWorkers)
			.map((worker) => worker.config.name)
			.sort(),
	];
	throw new BuildOutputConfigError(
		`The Build Output has no Worker named "${name}". Available Workers: ${available.join(", ")}.`
	);
}

export interface CIWorkerNameOverride {
	worker: BuildOutputWorker;
	workerNameOverridden: boolean;
}

/**
 * Deploy the selected Worker under `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME`, the
 * equivalent of Wrangler's `WRANGLER_CI_OVERRIDE_NAME`. Workers Builds sets it
 * to the connected Worker. Like Wrangler, only the deployed name changes;
 * bindings that name the configured Worker keep their targets.
 */
export function applyCIWorkerNameOverride(
	worker: BuildOutputWorker
): CIWorkerNameOverride {
	const name = process.env.CLOUDFLARE_CI_OVERRIDE_WORKER_NAME;
	if (!name || name === worker.config.name) {
		return { worker, workerNameOverridden: false };
	}
	log.warn(
		`Failed to match Worker name. Your config file is using the Worker name "${worker.config.name}", but the CI system expected "${name}". Overriding using the CI provided Worker name.`
	);
	return {
		worker: { ...worker, config: { ...worker.config, name } },
		workerNameOverridden: true,
	};
}

/**
 * Pass `CLOUDFLARE_CI_MATCH_WORKER_TAG` to deploy-helpers, which checks the
 * deployed Worker's tag through Wrangler's `WRANGLER_CI_MATCH_TAG`. Returns a
 * callback that restores the previous value.
 */
export function applyCIMatchWorkerTag(): () => void {
	const tag = process.env.CLOUDFLARE_CI_MATCH_WORKER_TAG;
	if (!tag) {
		return () => {};
	}
	const previous = process.env.WRANGLER_CI_MATCH_TAG;
	process.env.WRANGLER_CI_MATCH_TAG = tag;
	return () => {
		if (previous === undefined) {
			delete process.env.WRANGLER_CI_MATCH_TAG;
		} else {
			process.env.WRANGLER_CI_MATCH_TAG = previous;
		}
	};
}

/**
 * Convert the Worker config read from the Build Output Specification into the
 * deploy-helpers/Wrangler config shape expected by workers-utils.
 */
export function parseWorkerConfig(
	worker: BuildOutputWorker,
	rootConfig: ParsedBuildOutputRootConfig
): ParsedWorkerConfig {
	const builtConfig = worker.config;
	const { manifest: _manifest, ...workerConfig } = builtConfig;
	const wranglerRawConfig = convertToWranglerConfig({
		...rootConfig.settings,
		worker: workerConfig,
		// Build Output Containers are converted separately for deployment because
		// their image references are already resolved output values.
		containers: [],
	});

	// The output config stores the entrypoint inside manifest.mainModule, but
	// convertToWranglerConfig reads `entrypoint` (WorkerConfigSchema only), so
	// set `main` from the manifest against the on-disk bundle directory.
	if (builtConfig.manifest?.mainModule && worker.bundleDir) {
		wranglerRawConfig.main = path.join(
			worker.bundleDir,
			builtConfig.manifest.mainModule
		);
	}

	omitOwnWorkerDurableObjectScriptNames(wranglerRawConfig);

	const userConfigPath = path.resolve("cloudflare.config.ts");
	const { validationConfig, containerReferences } =
		prepareContainerlessValidationConfig(wranglerRawConfig);

	const validatedConfig = validateWranglerConfig(
		validationConfig,
		worker.configPath,
		userConfigPath
	);
	restoreContainerReferences(validatedConfig, containerReferences);
	const { containers: _containers, ...wranglerConfig } = validatedConfig;

	return {
		wranglerConfig,
		builtConfig,
	};
}

/**
 * `bindings.durableObject()` always names a Worker, so a binding to a class in
 * the Worker itself converts with `script_name` set to that Worker. Wrangler
 * configs and the API leave it out for such bindings, and the remote config
 * that deploys compare against never reports it, so keeping it would show a
 * difference that isn't there. Drop it: both forms bind the same class.
 */
function omitOwnWorkerDurableObjectScriptNames(rawConfig: RawConfig): void {
	const bindings = rawConfig.durable_objects?.bindings;
	if (!rawConfig.name || !bindings) {
		return;
	}
	rawConfig.durable_objects = {
		...rawConfig.durable_objects,
		bindings: bindings.map((binding) => {
			if (
				binding.script_name !== rawConfig.name ||
				binding.environment !== undefined
			) {
				return binding;
			}
			const { script_name: _scriptName, ...ownWorkerBinding } = binding;
			return ownWorkerBinding;
		}),
	};
}

export function validateWranglerConfig(
	rawConfig: RawConfig,
	builtConfigPath: string,
	userConfigPath: string
): Config {
	const { config, diagnostics } = normalizeAndValidateConfig(
		rawConfig,
		builtConfigPath,
		userConfigPath,
		{} // no need to pass in env/mode - already resolved at build
	);

	if (diagnostics.hasErrors()) {
		throw new BuildOutputConfigError(diagnostics.renderErrors());
	}

	if (diagnostics.hasWarnings()) {
		console.warn(diagnostics.renderWarnings());
	}

	return config;
}

/**
 * Validate the Worker without Containers, then restore the `container` fields
 * in its Durable Object configuration for deployment validation.
 */
function prepareContainerlessValidationConfig(rawConfig: RawConfig): {
	validationConfig: RawConfig;
	containerReferences: Map<string, string>;
} {
	const { containers: _containers, ...validationConfig } = rawConfig;
	const containerReferences = new Map<string, string>();

	if (validationConfig.exports !== undefined) {
		validationConfig.exports = Object.fromEntries(
			Object.entries(validationConfig.exports).map(
				([className, exportConfig]) => {
					if (
						!("container" in exportConfig) ||
						typeof exportConfig.container !== "string"
					) {
						return [className, exportConfig];
					}

					containerReferences.set(className, exportConfig.container);
					const { container: _container, ...containerlessExport } =
						exportConfig;
					return [className, containerlessExport];
				}
			)
		);
	}

	return { validationConfig, containerReferences };
}

function restoreContainerReferences(
	config: Config,
	containerReferences: Map<string, string>
): void {
	if (config.exports === undefined || containerReferences.size === 0) {
		return;
	}

	config.exports = Object.fromEntries(
		Object.entries(config.exports).map(([className, exportConfig]) => {
			const container = containerReferences.get(className);
			return [
				className,
				container === undefined ? exportConfig : { ...exportConfig, container },
			];
		})
	);
}
