import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { ForgeOpenApiDocument } from "./openapi.js";

const require = createRequire(import.meta.url);
const forgeDir = dirname(require.resolve("@cloudflare/forge/package.json"));
const forgeBin = join(forgeDir, "bin", "forge.cjs");

/** Applies `overlayPath` to `openapi` with `forge openapi overlay`. */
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
				// Pretty-printed Cloudflare OpenAPI output is ~30 MiB, well
				// over Node's 1 MiB default.
				maxBuffer: 256 * 1024 * 1024,
			}
		);
	} catch (error) {
		const stderr = (
			(error as { stderr?: Buffer | string }).stderr?.toString() ?? ""
		)
			.replace(/^forge: /, "")
			.trim();
		// forge omits the overlay path from apply-time errors; always add it.
		const message =
			stderr ||
			(error instanceof Error ? error.message : "forge openapi overlay failed");
		throw new Error(
			message.includes(overlayPath) ? message : `${overlayPath}: ${message}`,
			{ cause: error }
		);
	}
	return JSON.parse(stdout) as ForgeOpenApiDocument;
}
