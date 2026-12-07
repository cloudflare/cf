import { statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { ParsedSettings } from "@cloudflare/config";

export const CLOUDFLARE_CONFIG_FILENAME = "cloudflare.config.ts";

export interface LoadedProjectSettings {
	path: string;
	settings: ParsedSettings;
}

let loadedSettings:
	| {
			startDir: string;
			isPreview: boolean;
			result: LoadedProjectSettings | null;
	  }
	| undefined;
let projectConfigMode: string | undefined;

/** Set the mode supplied to function-form project configuration exports. */
export function setProjectConfigMode(mode: string | undefined): void {
	projectConfigMode = mode;
	loadedSettings = undefined;
}

export function findCloudflareConfig(startDir = process.cwd()): string | null {
	let dir = resolve(startDir);

	while (true) {
		const configPath = join(dir, CLOUDFLARE_CONFIG_FILENAME);
		try {
			if (statSync(configPath).isFile()) {
				return configPath;
			}
		} catch {
			// Keep searching when the candidate does not exist or cannot be read.
		}

		const parent = dirname(dir);
		if (parent === dir) {
			return null;
		}
		dir = parent;
	}
}

export async function loadProjectSettings(
	startDir = process.cwd(),
	options: { isPreview?: boolean } = {}
): Promise<LoadedProjectSettings | null> {
	const resolvedStartDir = resolve(startDir);
	const isPreview = options.isPreview ?? false;
	loadedSettings = undefined;

	const configPath = findCloudflareConfig(resolvedStartDir);
	if (!configPath) {
		loadedSettings = { startDir: resolvedStartDir, isPreview, result: null };
		return null;
	}

	const { loadAndParseConfigSettings } = await import("@cloudflare/config");
	const { settings } = await loadAndParseConfigSettings(configPath, {
		isPreview,
		mode: projectConfigMode,
	});

	const result: LoadedProjectSettings = { path: configPath, settings };
	loadedSettings = { startDir: resolvedStartDir, isPreview, result };
	return result;
}

/**
 * Load `worker.name` from the nearest cloudflare.config.ts, evaluated with the
 * current `--mode`. Returns `undefined` when there is no project config or it
 * defines no Worker. Config load and validation errors are surfaced to the caller.
 */
export async function loadProjectWorkerName(
	startDir = process.cwd()
): Promise<{ name: string; path: string } | undefined> {
	const configPath = findCloudflareConfig(resolve(startDir));
	if (!configPath) {
		return undefined;
	}
	const { ConfigValidationError, loadAndParseConfig } =
		await import("@cloudflare/config");
	const { config } = await loadAndParseConfig(configPath, {
		isPreview: false,
		mode: projectConfigMode,
	}).catch((cause: unknown) => {
		// Its message already names the file and lists the problems
		if (cause instanceof ConfigValidationError) {
			throw cause;
		}
		throw new Error(
			`Could not load ${CLOUDFLARE_CONFIG_FILENAME} (${configPath}): ${cause instanceof Error ? cause.message : String(cause)}`,
			{ cause }
		);
	});
	const name = config.worker?.name;
	return name ? { name, path: configPath } : undefined;
}

export function getLoadedProjectSettings(
	startDir = process.cwd(),
	options: { isPreview?: boolean } = {}
): LoadedProjectSettings | null | undefined {
	const resolvedStartDir = resolve(startDir);
	const isPreview = options.isPreview ?? false;
	return loadedSettings?.startDir === resolvedStartDir &&
		loadedSettings.isPreview === isPreview
		? loadedSettings.result
		: undefined;
}

export function clearLoadedProjectSettings(): void {
	loadedSettings = undefined;
	projectConfigMode = undefined;
}
