import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { generateTypes, loadAndParseConfig } from "@cloudflare/config";
import { appendRuntimeTypes } from "@cloudflare/runtime-types";

export const TYPES_OUTPUT_PATH = path.join(
	".cloudflare",
	"types",
	"index.d.ts"
);

export interface GenerateWorkerTypesOptions {
	configPath: string;
	outputPath?: string;
	mode: string | undefined;
	includeRuntime: boolean;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}

async function isSameFile(pathA: string, pathB: string): Promise<boolean> {
	if (pathA === pathB) {
		return true;
	}
	try {
		const [statA, statB] = await Promise.all([
			fsp.stat(pathA, { bigint: true }),
			fsp.stat(pathB, { bigint: true }),
		]);
		if (statA.ino !== 0n && statB.ino !== 0n) {
			return statA.dev === statB.dev && statA.ino === statB.ino;
		}
		const [realA, realB] = await Promise.all([
			fsp.realpath(pathA),
			fsp.realpath(pathB),
		]);
		return realA === realB;
	} catch (error) {
		if (
			isNodeError(error) &&
			(error.code === "ENOENT" || error.code === "ENOTDIR")
		) {
			return false;
		}
		throw error;
	}
}

/**
 * Writes generated Worker types to `outputPath` (or `.cloudflare/types/index.d.ts`
 * next to `configPath`) and returns its absolute path. Shared by
 * `cf workers types` and the `cf init` scaffold.
 */
export async function generateWorkerTypes(
	options: GenerateWorkerTypesOptions
): Promise<string> {
	const configPath = path.resolve(options.configPath);
	const projectRoot = path.dirname(configPath);
	const outputPath =
		options.outputPath !== undefined
			? path.resolve(options.outputPath)
			: path.join(projectRoot, TYPES_OUTPUT_PATH);

	if (await isSameFile(configPath, outputPath)) {
		throw new Error(
			`Output path cannot overwrite the config file: ${outputPath}`
		);
	}

	const { config } = await loadAndParseConfig(configPath, {
		isPreview: false,
		mode: options.mode,
	});

	const worker = config.worker;
	if (worker === undefined) {
		throw new Error(
			`${path.basename(configPath)} must define a Worker to generate types.`
		);
	}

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
