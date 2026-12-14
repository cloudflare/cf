import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { x } from "tinyexec";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { findOwnPackageJson } from "../../lib/delegate.js";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

vi.mock("node:child_process", { spy: true });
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
	let registry: unknown;
	let vpNode: string | undefined;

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
		vi.mocked(spawn).mockReset();
		vi.mocked(findOwnPackageJson)
			.mockReset()
			.mockReturnValue(join(process.cwd(), install, "package.json"));
		registry = undefined;
		vpNode = undefined;
		vi.mocked(x)
			.mockReset()
			.mockImplementation((name, args) => {
				if (name === "vp" && args?.[0] === "list") {
					return probeResult(
						JSON.stringify([{ name: "cf", version: "1.2.3", installId }]),
						0
					);
				}
				if (name === "vp" && args?.[0] === "env") {
					return vpNode === undefined
						? probeResult("", 1)
						: probeResult(JSON.stringify({ node: { version: vpNode } }), 0);
				}
				if (args?.includes("view")) {
					return registry === undefined
						? probeResult("", 1)
						: probeResult(JSON.stringify(registry), 0);
				}
				return probeResult("", 1);
			});
	});

	it("installs the tag with the Node.js Vite+ uses when the release supports it", async () => {
		registry = { version: "1.3.0", engines: { node: ">=26.0.0" } };
		vpNode = "26.15.0";

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toEqual({
			dryRun: true,
			scope: "global",
			cwd: tmpdir(),
			command: ["vp", "add", "--global", "--node", "26.15.0", "cf@latest"],
		});
		expect(x).toHaveBeenCalledWith(
			expect.any(String),
			expect.arrayContaining(["view", "cf@latest", "version", "engines"]),
			expect.any(Object)
		);
	});

	it("checks the release against the Node.js Vite+ uses, not the one running cf", async () => {
		registry = { version: "1.3.0", engines: { node: ">=22.1.0" } };
		vpNode = "22.0.0";

		await expect(runCf(["self-update", "next"])).rejects.toThrow(
			"cf 1.3.0 requires Node.js >=22.1.0, but Vite+ would install it with Node.js 22.0.0."
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("uses the running Node.js when Vite+ does not report one", async () => {
		registry = { version: "1.3.0" };

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: [
				"vp",
				"add",
				"--global",
				"--node",
				process.versions.node,
				"cf@latest",
			],
		});
	});

	it("accepts a registry answer without an engines field", async () => {
		registry = "1.3.0";
		vpNode = "24.22.1";

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["vp", "add", "--global", "--node", "24.22.1", "cf@latest"],
		});
	});

	it("refuses to update when the registry cannot be checked", async () => {
		vpNode = "24.22.1";

		await expect(runCf(["self-update"])).rejects.toThrow(
			"Could not look up cf@latest in the npm registry"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("refuses to replace the running cf with an older release", async () => {
		registry = { version: "1.2.0" };
		vpNode = "24.22.1";

		await expect(runCf(["self-update"])).rejects.toThrow(
			"cf@latest is 1.2.0, which is older than the installed cf 1.2.3. To install it anyway, run cf self-update 1.2.0."
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("leaves an installation that is already up to date unchanged", async () => {
		registry = { version: "1.2.3", engines: { node: ">=999.0.0" } };
		vpNode = "24.22.1";

		await expect(runCf(["self-update"])).resolves.toEqual({ exitCode: 0 });

		expect(spawn).not.toHaveBeenCalled();
		expect(std.err).toContain("cf 1.2.3 is already installed");
	});

	it("installs an exact version without looking it up", async () => {
		await runCf(["self-update", "1.2.0", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["vp", "add", "--global", "cf@1.2.0"],
		});
		expect(x).not.toHaveBeenCalledWith(
			expect.any(String),
			expect.arrayContaining(["view"]),
			expect.any(Object)
		);
	});
});
