import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it } from "vite-plus/test";
import pkg from "../../package.json" with { type: "json" };

const BIN = fileURLToPath(new URL("../../bin/cf", import.meta.url));
const MIN_NODE_VERSION = /const MIN_NODE_VERSION = "([^"]+)";/.exec(
	readFileSync(BIN, "utf8")
)?.[1];
const VERSION_ERROR = `cf requires Node.js v${MIN_NODE_VERSION} or newer.`;

// Spawns the real bin/cf with `process.versions.node` replaced before it
// runs, so the startup check sees each version without installing it.
function runBinAs(nodeVersion: string) {
	const preload = `Object.defineProperty(process, "versions", { value: { ...process.versions, node: ${JSON.stringify(nodeVersion)} } });`;
	return spawnSync(
		process.execPath,
		[
			"--import",
			`data:text/javascript,${encodeURIComponent(preload)}`,
			BIN,
			"--version",
		],
		{ cwd: process.cwd(), encoding: "utf8" }
	);
}

describe("bin/cf Node.js version check", () => {
	runInTempDir();

	it("matches the engines.node floor", () => {
		expect(pkg.engines.node).toBe(`>=${MIN_NODE_VERSION}`);
	});

	it.each(["22.18.0", "22.0.0", "21.99.99", "20.19.0", "not-a-version"])(
		"rejects Node.js %s",
		(version) => {
			const result = runBinAs(version);

			expect(result.status).toBe(1);
			expect(result.stderr).toContain(VERSION_ERROR);
			expect(result.stderr).toContain(`You are using v${version}.`);
			expect(result.stdout).toBe("");
		}
	);

	// Accepted versions continue into the bundle, which may not be built
	// here, so only the absence of the version error is asserted.
	it.each([
		"22.19.0",
		"22.19.0-nightly20261201",
		"22.20.0",
		"24.0.0",
		"26.0.0",
		"27.1.0",
	])("accepts Node.js %s", (version) => {
		expect(runBinAs(version).stderr).not.toContain(VERSION_ERROR);
	});
});
