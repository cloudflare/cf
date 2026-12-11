import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import {
	checkNodeVersion,
	parseSupportedNodeRanges,
	SUPPORTED_NODE_RANGES,
} from "../../lib/node-version.js";

// packages/cli/package.json — the sync test feeds its engines.node value
// through the same parser, so bin/cf and engines cannot drift apart.
const PKG_PATH = fileURLToPath(
	new URL("../../../package.json", import.meta.url)
);

describe("checkNodeVersion", () => {
	it.each(["22.23.0", "22.24.5", "24.22.0", "26.12.0", "26.13.1"])(
		"accepts supported Node.js %s silently",
		(version) => {
			expect(checkNodeVersion(version)).toEqual({ status: "ok" });
		}
	);

	it("accepts a prerelease on a supported floor", () => {
		expect(checkNodeVersion("22.23.0-nightly.20261201")).toEqual({
			status: "ok",
		});
	});

	it.each([
		"22.0.0",
		"22.18.0",
		"23.6.1",
		"24.14.1",
		"25.4.2",
		"26.11.9",
		"27.1.0",
	])("warns on Node.js %s without failing it", (version) => {
		const check = checkNodeVersion(version);
		if (check.status !== "outOfRange") {
			throw new Error(`Expected outOfRange, got ${check.status}`);
		}
		expect(check.warning).toContain(version);
		expect(check.warning).toContain(SUPPORTED_NODE_RANGES);
		expect(check.warning).not.toContain("\n");
		expect(check.warning.endsWith("\n")).toBe(false);
	});

	it.each(["20.19.0", "21.7.3"])(
		"rejects Node.js %s below the supported floor",
		(version) => {
			const check = checkNodeVersion(version);
			if (check.status !== "unsupported") {
				throw new Error(`Expected unsupported, got ${check.status}`);
			}
			expect(check.error).toContain("cf requires Node.js");
			expect(check.error).toContain(SUPPORTED_NODE_RANGES);
			expect(check.error).toContain(version);
			expect(check.error).toContain(
				"Consider using a Node.js version manager such as https://github.com/nvm-sh/nvm."
			);
			expect(check.error.endsWith("\n")).toBe(false);
		}
	);

	it("rejects an unparseable version", () => {
		const check = checkNodeVersion("not-a-version");
		if (check.status !== "unsupported") {
			throw new Error(`Expected unsupported, got ${check.status}`);
		}
		expect(check.error).toContain("cf requires Node.js");
		expect(check.error).toContain(SUPPORTED_NODE_RANGES);
		expect(check.error).toContain("not-a-version");
	});
});

describe("parseSupportedNodeRanges", () => {
	it("parses the supported ranges", () => {
		expect(parseSupportedNodeRanges(SUPPORTED_NODE_RANGES)).toEqual([
			{ major: 22, minor: 23, patch: 0 },
			{ major: 24, minor: 22, patch: 0 },
			{ major: 26, minor: 12, patch: 0 },
		]);
	});

	it.each(["^22", ">=22", "22.23.0 || 24.22.0"])(
		"rejects the malformed spec %s",
		(spec) => {
			expect(() => parseSupportedNodeRanges(spec)).toThrow();
		}
	);
});

describe("engines.node sync", () => {
	it("keeps SUPPORTED_NODE_RANGES equal to engines.node", () => {
		const pkg = JSON.parse(readFileSync(PKG_PATH, "utf8")) as {
			engines: { node: string };
		};
		expect(parseSupportedNodeRanges(pkg.engines.node)).toEqual(
			parseSupportedNodeRanges(SUPPORTED_NODE_RANGES)
		);
	});
});
