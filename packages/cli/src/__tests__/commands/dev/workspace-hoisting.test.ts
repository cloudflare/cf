import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { makeExecutable, nodeScript } from "../../helpers/executable.js";
import { runCf } from "../../helpers/run-cf.js";

/**
 * cloudflare/cf#60: a Worker directory (cloudflare.config.ts + vite.config.ts)
 * with no package.json of its own, inside a workspace whose root declares and
 * installs @cloudflare/vite-plugin, cannot be built with a bare `cf build`.
 */
describe("cf build in a workspace Worker directory without a package.json", () => {
	runInTempDir();
	const std = mockConsoleMethods();
	afterEach(() => vi.restoreAllMocks());

	it("runs Vite when the plugin is declared and installed at the workspace root", async () => {
		await seed({
			"package.json": JSON.stringify({
				name: "workspace",
				workspaces: ["packages/*"],
				devDependencies: { "@cloudflare/vite-plugin": "^2.0.0-rc.0" },
			}),
			"packages/api/package.json": JSON.stringify({ name: "api" }),
			"packages/api/src/register/cloudflare.config.ts": "export default {};",
			"packages/api/src/register/vite.config.ts": `import { cloudflare } from '@cloudflare/vite-plugin'; export default { plugins: [cloudflare()] };`,
			"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
				version: "2.0.0-rc.0",
			}),
			"node_modules/vite/package.json": JSON.stringify({
				bin: { vite: "cli.js" },
			}),
			"node_modules/.bin/vite": nodeScript('require("../vite/cli.js");'),
			"node_modules/vite/cli.js": nodeScript(
				'require("node:fs").writeFileSync("argv.json", JSON.stringify(process.argv.slice(2)));'
			),
		});
		makeExecutable("node_modules/vite/cli.js");
		makeExecutable("node_modules/.bin/vite", { npmBin: true });
		process.chdir(resolve("packages/api/src/register"));

		await runCf(["build", "--mode", "staging"]).catch(() => undefined);

		expect(std.err).not.toMatch(/No Cloudflare dev server is installed/);
		expect(existsSync("argv.json")).toBe(true);
		expect(JSON.parse(readFileSync("argv.json", "utf8"))).toEqual([
			"build",
			"--mode",
			"staging",
		]);
	});
});
