import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { getExecutableName } from "../../commands/completions/install.js";

const packageDir = fileURLToPath(new URL("../../../", import.meta.url));

describe("getExecutableName", () => {
	const originalArgv = process.argv;

	afterEach(() => {
		process.argv = originalArgv;
		vi.unstubAllEnvs();
	});

	it("is cf by default", () => {
		vi.stubEnv("CF_EXECUTABLE_NAME", undefined);
		process.argv = ["node", join("/usr/local/bin", "cf")];

		expect(getExecutableName()).toBe("cf");
	});

	it("is cloudflare when the cloudflare bin recorded its name", () => {
		// Package-manager shims run `node <package>/bin/cf`, so argv[1] alone
		// can't show which name the user typed.
		vi.stubEnv("CF_EXECUTABLE_NAME", "cloudflare");
		process.argv = ["node", join("/node_modules/cf/bin", "cf")];

		expect(getExecutableName()).toBe("cloudflare");
	});

	it("is cloudflare when argv names the cloudflare bin", () => {
		vi.stubEnv("CF_EXECUTABLE_NAME", undefined);
		process.argv = ["node", join("/node_modules/cf/bin", "cloudflare")];

		expect(getExecutableName()).toBe("cloudflare");
	});

	it("ignores any other recorded name", () => {
		vi.stubEnv("CF_EXECUTABLE_NAME", "other");
		process.argv = ["node", join("/usr/local/bin", "cf")];

		expect(getExecutableName()).toBe("cf");
	});
});

describe("the cloudflare bin", () => {
	it("is a separate entry that records its name before loading cf", () => {
		const pkg = JSON.parse(
			readFileSync(join(packageDir, "package.json"), "utf-8")
		) as { bin: Record<string, string> };

		expect(pkg.bin.cf).toBe("./bin/cf");
		expect(pkg.bin.cloudflare).toBe("./bin/cloudflare");
		expect(existsSync(join(packageDir, pkg.bin.cloudflare ?? ""))).toBe(true);

		const source = readFileSync(join(packageDir, "bin/cloudflare"), "utf-8");
		const records = source.indexOf('CF_EXECUTABLE_NAME = "cloudflare"');
		expect(source.startsWith("#!/usr/bin/env node\n")).toBe(true);
		expect(records).toBeGreaterThan(-1);
		expect(records).toBeLessThan(source.indexOf('import("./cf")'));
	});
});
