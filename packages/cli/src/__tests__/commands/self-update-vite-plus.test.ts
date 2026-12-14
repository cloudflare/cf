import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { x } from "tinyexec";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { findOwnPackageJson } from "../../lib/delegate.js";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

vi.mock("tinyexec", { spy: true });
vi.mock("../../lib/delegate.js", { spy: true });

const installId = "97da9e35-a49d-465e-9aae-2df784be832f";

function probeResult(stdout: string, exitCode: number) {
	return Promise.resolve({
		stdout,
		stderr: "",
		exitCode,
	}) as unknown as ReturnType<typeof x>;
}

function preview(): unknown {
	return JSON.parse(String(vi.mocked(console.log).mock.lastCall?.[0]));
}

describe("cf self-update with a global Vite+ install", () => {
	runInTempDir();
	const std = mockOutputStreams();
	let registry: { stdout: string; exitCode: number };

	beforeEach(async () => {
		const install = join(
			"vp",
			"packages",
			"cf",
			installId,
			"lib",
			"node_modules",
			"cf"
		);
		await seed({
			[join(install, "package.json")]: JSON.stringify({
				name: "cf",
				version: "1.2.3",
			}),
		});
		vi.mocked(findOwnPackageJson)
			.mockReset()
			.mockReturnValue(join(process.cwd(), install, "package.json"));
		registry = { stdout: "", exitCode: 1 };
		vi.mocked(x)
			.mockReset()
			.mockImplementation((name, args) => {
				if (name === "vp") {
					return probeResult(
						JSON.stringify([{ name: "cf", version: "1.2.3", installId }]),
						0
					);
				}
				if (args?.includes("view")) {
					return probeResult(registry.stdout, registry.exitCode);
				}
				return probeResult("", 1);
			});
	});

	it("pins the resolved release when it supports the running Node.js", async () => {
		registry = {
			stdout: JSON.stringify({
				version: "1.3.0",
				engines: { node: `>=${process.versions.node}` },
			}),
			exitCode: 0,
		};

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toEqual({
			dryRun: true,
			scope: "global",
			cwd: tmpdir(),
			command: ["vp", "add", "--global", "cf@1.3.0"],
		});
		expect(x).toHaveBeenCalledWith(
			expect.any(String),
			expect.arrayContaining(["view", "cf@latest", "version", "engines"]),
			expect.any(Object)
		);
	});

	it("names the required Node.js range when the release does not support it", async () => {
		registry = {
			stdout: JSON.stringify({
				version: "1.3.0",
				engines: { node: "^999.0.0" },
			}),
			exitCode: 0,
		};

		await expect(runCf(["self-update", "next", "--dry-run"])).rejects.toThrow(
			`cf 1.3.0 requires Node.js ^999.0.0, but this installation runs on Node.js ${process.versions.node}.`
		);
	});

	it("pins a release without an engines field", async () => {
		registry = { stdout: JSON.stringify("1.3.0"), exitCode: 0 };

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["vp", "add", "--global", "cf@1.3.0"],
		});
	});

	it("warns and lets vp choose when the registry cannot be reached", async () => {
		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["vp", "update", "--global", "--latest", "cf"],
		});
		expect(std.err).toContain("Could not resolve cf@latest");
	});
});
