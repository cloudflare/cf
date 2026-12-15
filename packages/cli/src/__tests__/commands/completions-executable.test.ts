import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	getExecutableName,
	renderScript,
} from "../../commands/completions/install.js";

const packageDir = fileURLToPath(new URL("../../../", import.meta.url));
const hasBash = spawnSync("bash", ["--version"]).status === 0;

describe("getExecutableName", () => {
	const originalArgv = process.argv;

	afterEach(() => {
		process.argv = originalArgv;
	});

	it("is cf when argv names the cf bin", () => {
		process.argv = ["node", join("/node_modules/cf/bin", "cf")];

		expect(getExecutableName()).toBe("cf");
	});

	it("is cloudflare when argv names the cloudflare bin", () => {
		// Links and package-manager shims run each bin by its own path.
		process.argv = ["node", join("/node_modules/cf/bin", "cloudflare")];

		expect(getExecutableName()).toBe("cloudflare");
	});
});

describe("the cloudflare bin", () => {
	it("is a separate entry file that loads cf", () => {
		const pkg = JSON.parse(
			readFileSync(join(packageDir, "package.json"), "utf-8")
		) as { bin: Record<string, string> };

		expect(pkg.bin.cf).toBe("./bin/cf");
		expect(pkg.bin.cloudflare).toBe("./bin/cloudflare");
		expect(existsSync(join(packageDir, pkg.bin.cloudflare ?? ""))).toBe(true);

		const source = readFileSync(join(packageDir, "bin/cloudflare"), "utf-8");
		// Windows checkouts may convert line endings.
		expect(source).toMatch(/^#!\/usr\/bin\/env node\r?\n/);
		expect(source).toContain('await import("./cf");');
	});
});

describe("bash scripts for both names", () => {
	runInTempDir();

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it.runIf(hasBash && process.platform !== "win32")(
		"can be sourced in one shell, even with errexit",
		() => {
			mkdirSync("scripts");
			writeFileSync("scripts/cf.bash", renderScript("bash", "cf"));
			writeFileSync(
				"scripts/cloudflare.bash",
				renderScript("bash", "cloudflare")
			);

			const result = spawnSync(
				"bash",
				[
					"--noprofile",
					"--norc",
					"-e",
					"-c",
					"source scripts/cf.bash; source scripts/cloudflare.bash; complete -p cf; complete -p cloudflare",
				],
				{ encoding: "utf-8" }
			);

			expect(result.stderr).toBe("");
			expect(result.status).toBe(0);
			expect(result.stdout).toContain("-F __cf_complete cf");
			expect(result.stdout).toContain("-F __cloudflare_complete cloudflare");
		}
	);
});
