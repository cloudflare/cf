import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { generateTypes, loadAndParseConfig } from "@cloudflare/config";
import { appendRuntimeTypes } from "@cloudflare/runtime-types";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	formatConfigIssues,
} from "#lib/project-settings.js";

export const TYPES_OUTPUT_PATH = path.join(
	".cloudflare",
	"types",
	"index.d.ts"
);

export interface GenerateWorkerTypesOptions {
	configPath: string;
	mode: string | undefined;
	includeRuntime: boolean;
}

/**
 * Writes `.cloudflare/types/index.d.ts` next to `configPath` and returns its
 * absolute path. Shared by `cf workers types` and the `cf init` scaffold.
 */
export async function generateWorkerTypes(
	options: GenerateWorkerTypesOptions
): Promise<string> {
	const { configPath } = options;
	const loaded = await loadAndParseConfig(configPath, {
		isPreview: false,
		mode: options.mode,
	});
	if (!loaded.result.success) {
		throw new Error(
			`Invalid ${CLOUDFLARE_CONFIG_FILENAME}:\n${formatConfigIssues(loaded.result.error.issues)}`
		);
	}

	const worker = loaded.result.data.worker;
	if (worker === undefined) {
		throw new Error(
			`${CLOUDFLARE_CONFIG_FILENAME} must define a Worker to generate types.`
		);
	}

	const projectRoot = path.dirname(configPath);
	const outputPath = path.join(projectRoot, TYPES_OUTPUT_PATH);
	let existingContent: string | undefined;
	try {
		existingContent = await fsp.readFile(outputPath, "utf8");
	} catch {
		// The output does not exist yet.
	}

	let content = generateTypes({
		configPath,
		outputPath,
		packageName: "cf/config",
	});
	if (options.includeRuntime) {
		content = await appendRuntimeTypes(content, {
			compatibilityDate: worker.compatibilityDate,
			compatibilityFlags: worker.compatibilityFlags ?? [],
			existingContent,
		});
	}

	if (existingContent !== content) {
		await fsp.mkdir(path.dirname(outputPath), { recursive: true });
		await fsp.writeFile(outputPath, content);
	}
	return outputPath;
}
