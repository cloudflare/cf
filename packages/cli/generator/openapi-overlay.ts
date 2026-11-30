import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { ForgeOpenApiDocument } from "./openapi.js";

const require = createRequire(import.meta.url);
const forgeDir = dirname(require.resolve("@cloudflare/forge/package.json"));
const forgeBin = join(forgeDir, "bin", "forge.cjs");

/**
 * Applies `overlayPath` to `openapi` with `forge openapi overlay` and
 * returns the merged document. Shells out to the `@cloudflare/forge` CLI
 * so there is only one overlay engine in the pipeline.
 */
export async function applyOpenApiOverlay(
	openapi: ForgeOpenApiDocument,
	overlayPath: string
): Promise<ForgeOpenApiDocument> {
	let stdout: string;
	try {
		stdout = execFileSync(
			process.execPath,
			[forgeBin, "openapi", "overlay", "-", overlayPath],
			{ encoding: "utf8", input: JSON.stringify(openapi), stdio: ["pipe", "pipe", "pipe"] }
		);
	} catch (error) {
		const stderr =
			(error as { stderr?: Buffer | string }).stderr?.toString() ?? "";
		throw new Error(
			stderr.replace(/^forge: /, "").trim() ||
				`${overlayPath}: forge openapi overlay failed`,
			{ cause: error }
		);
	}
	return JSON.parse(stdout) as ForgeOpenApiDocument;
}
