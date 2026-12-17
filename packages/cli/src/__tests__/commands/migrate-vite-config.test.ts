import { stat } from "node:fs/promises";
import path from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it } from "vite-plus/test";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

async function fileExists(file: string): Promise<boolean> {
	try {
		return (await stat(file)).isFile();
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT") {
			return false;
		}
		throw error;
	}
}

// https://github.com/cloudflare/cf/issues/1070
describe("cf migrate with a Vite config that project setup cannot edit", () => {
	runInTempDir();

	mockOutputStreams();

	it("leaves no cloudflare.config.ts behind unless the migration succeeds", async () => {
		await seed({
			"package.json": JSON.stringify({
				name: "cf-migrate-repro",
				type: "module",
				devDependencies: {
					vite: "^8.0.0",
					"@cloudflare/vite-plugin": "^1.0.0",
					wrangler: "^4.0.0",
					"@vitejs/plugin-react": "^6.0.0",
				},
			}),
			"package-lock.json": "{}",
			"wrangler.jsonc": JSON.stringify({
				name: "cf-migrate-repro",
				main: "src/worker.ts",
				compatibility_date: "2026-12-01",
			}),
			"src/worker.ts":
				'export default { fetch() { return new Response("Hello"); } };',
			// The Cloudflare plugin is already wired up, but not in a plain `plugins` array
			"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
	plugins:
		mode === "test"
			? [react()]
			: [cloudflare({ viteEnvironment: { name: "ssr" } }), react()],
}));
`,
		});

		const outcome = await runCf(["migrate", "--force"], { CI: "true" }).catch(
			(error: unknown) => error
		);
		const succeeded =
			typeof outcome === "object" &&
			outcome !== null &&
			"exitCode" in outcome &&
			outcome.exitCode === 0;

		// A failed migration must not leave the project half-migrated: the
		// leftover file makes every retry refuse to run
		expect(
			await fileExists(path.join(process.cwd(), "cloudflare.config.ts"))
		).toBe(succeeded);
	});
});
