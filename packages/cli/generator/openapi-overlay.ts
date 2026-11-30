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
			{
				encoding: "utf8",
				input: JSON.stringify(openapi),
				stdio: ["pipe", "pipe", "pipe"],
				// The Cloudflare OpenAPI spec is > 1 MiB, so Node's default
				// 1 MiB stdio buffer rejects both stdin and stdout.
				maxBuffer: 512 * 1024 * 1024,
			}
		);
	} catch (error) {
		const stderr = (
			(error as { stderr?: Buffer | string }).stderr?.toString() ?? ""
		)
			.replace(/^forge: /, "")
			.trim();
		// forge prefixes overlay parse errors with the overlay path but
		// surfaces apply-time errors on their own. Always include the path
		// so callers can tell which overlay failed.
		const message = stderr || "forge openapi overlay failed";
		throw new Error(
			message.includes(overlayPath) ? message : `${overlayPath}: ${message}`,
			{ cause: error }
		);
	}
	return JSON.parse(stdout) as ForgeOpenApiDocument;
}
