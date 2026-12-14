import { spawn } from "node:child_process";
import { chmod, mkdir, realpath, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { x } from "tinyexec";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { findOwnPackageJson } from "../../lib/delegate.js";
import { createChildProcessController } from "../../lib/process.js";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";
import type { ChildProcess } from "node:child_process";
import type * as FsPromises from "node:fs/promises";

vi.mock("node:child_process", { spy: true });
vi.mock("node:fs/promises", { spy: true });
vi.mock("tinyexec", { spy: true });
vi.mock("../../lib/delegate.js", { spy: true });
vi.mock("../../lib/process.js", { spy: true });

const { realpath: realpathActual } =
	await vi.importActual<typeof FsPromises>("node:fs/promises");

const installedPackage = JSON.stringify({ name: "cf", version: "1.2.3" });

function preview(): unknown {
	return JSON.parse(String(vi.mocked(console.log).mock.lastCall?.[0]));
}

function probeResult(stdout: string, exitCode: number) {
	return Promise.resolve({
		stdout,
		stderr: "",
		exitCode,
	}) as unknown as ReturnType<typeof x>;
}

describe("cf self-update", () => {
	runInTempDir();
	const std = mockOutputStreams();

	beforeEach(() => {
		vi.mocked(spawn).mockReset();
		vi.mocked(x)
			.mockReset()
			.mockImplementation(() => probeResult("", 1));
		vi.mocked(findOwnPackageJson).mockReset();
		vi.mocked(createChildProcessController).mockReset();
		vi.mocked(realpath).mockReset();
	});

	async function mockLocalInstall(files: Record<string, string> = {}) {
		await seed({
			"package.json": JSON.stringify({ devDependencies: { cf: "^1.2.3" } }),
			"node_modules/cf/package.json": installedPackage,
			...files,
		});
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(process.cwd(), "node_modules", "cf", "package.json")
		);
	}

	function mockUpdateExit(code: number | null, signal: NodeJS.Signals | null) {
		vi.mocked(spawn).mockReturnValue({} as ChildProcess);
		vi.mocked(createChildProcessController).mockReturnValue({
			exited: Promise.resolve({ code, signal }),
			terminationRequested: false,
			terminate: vi.fn(),
			waitForShutdown: vi.fn(async () => {}),
		});
	}

	it.each([
		{ tag: "latest", resolved: '"1.2.3"', missingAlias: false, skip: true },
		{ tag: "1.2.3", resolved: undefined, missingAlias: false, skip: true },
		{ tag: "latest", resolved: '"1.2.4"', missingAlias: false, skip: false },
		{ tag: "latest", resolved: "", missingAlias: false, skip: false },
		{ tag: "latest", resolved: '"1.2.3"', missingAlias: true, skip: false },
	])(
		"checks the installed global npm version ($tag, registry $resolved, missing alias $missingAlias)",
		async ({ tag, resolved, missingAlias, skip }) => {
			const windows = process.platform === "win32";
			const modules = windows
				? "prefix/node_modules"
				: "prefix/lib/node_modules";
			const bin = windows ? "prefix" : "prefix/bin";
			const entrypoint = `${modules}/cf/bin/cf`;
			await seed({
				[`${modules}/cf/package.json`]: installedPackage,
				[entrypoint]: "#!/usr/bin/env node\n",
			});
			await mkdir(bin, { recursive: true });
			if (!windows) {
				await chmod(entrypoint, 0o755);
			}
			for (const alias of missingAlias ? ["cf"] : ["cf", "cloudflare"]) {
				if (windows) {
					await seed(
						Object.fromEntries(
							["", ".cmd", ".ps1"].map((extension) => [
								`${bin}/${alias}${extension}`,
								'node "$basedir/node_modules/cf/bin/cf"',
							])
						)
					);
				} else {
					await symlink(join(process.cwd(), entrypoint), `${bin}/${alias}`);
				}
			}
			const globalRoot = join(process.cwd(), modules);
			vi.mocked(findOwnPackageJson).mockReturnValue(
				join(globalRoot, "cf", "package.json")
			);
			vi.mocked(x).mockImplementation((name, args) => {
				if (args?.includes("view")) {
					return probeResult(resolved ?? "", resolved ? 0 : 1);
				}
				return name === "npm" && args?.[0] === "root"
					? probeResult(globalRoot, 0)
					: probeResult("", 1);
			});
			mockUpdateExit(0, null);

			await expect(runCf(["self-update", tag])).resolves.toEqual({
				exitCode: 0,
			});

			if (skip) {
				expect(spawn).not.toHaveBeenCalled();
				expect(std.err).toContain("cf 1.2.3 is already installed");
			} else {
				expect(spawn).toHaveBeenCalledOnce();
			}
		}
	);

	it("shows the self-update command in help without probing", async () => {
		await expect(runCf(["self-update", "--help"])).resolves.toEqual({
			exitCode: 0,
		});
		expect(std.out).toContain("self-update [target]");
		expect(std.out).toContain("Update the current installation of cf");
		expect(std.out).toContain("--dry-run");
		expect(x).not.toHaveBeenCalled();
	});

	it("lists self-update in root help and hides its aliases", async () => {
		await expect(runCf(["--help"])).resolves.toEqual({ exitCode: 0 });
		expect(std.out).toContain("self-update [target]");
		expect(std.out).not.toContain("self-upgrade");
		expect(std.out).not.toMatch(/^\s+update \[target\]/m);
	});

	it.each([
		["package-lock.json", ["npm", "install", "cf@latest", "--save-dev"]],
		["pnpm-lock.yaml", ["pnpm", "update", "cf@latest"]],
		[
			"yarn.lock",
			["yarn", "add", "cf@latest", "--dev", "--ignore-workspace-root-check"],
		],
		["bun.lock", ["bun", "add", "cf@latest", "--dev"]],
	])(
		"uses the owning project's %s from a subdirectory",
		async (lockfile, command) => {
			await mockLocalInstall({ [lockfile]: "" });
			const cwd = process.cwd();
			await mkdir("src");
			process.chdir("src");

			await expect(runCf(["self-update", "--dry-run"])).resolves.toEqual({
				exitCode: 0,
			});

			expect(preview()).toEqual({
				dryRun: true,
				scope: "local",
				cwd,
				command,
			});
			expect(x).not.toHaveBeenCalled();
			expect(spawn).not.toHaveBeenCalled();
		}
	);

	it("uses install metadata before the manifest and lockfile", async () => {
		await mockLocalInstall({
			"package.json": JSON.stringify({
				packageManager: "npm@11.0.0",
				dependencies: { cf: "1.2.3" },
			}),
			"package-lock.json": "{}",
			"node_modules/.pnpm/.modules.yaml": "",
		});

		await runCf(["self-update", "next", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["pnpm", "update", "cf@next"],
		});
	});

	it("updates the workspace that declares the hoisted dependency", async () => {
		await mockLocalInstall({
			"package.json": JSON.stringify({
				packageManager: "yarn@4.0.0",
				workspaces: ["apps/*"],
			}),
			"apps/web/package.json": JSON.stringify({
				optionalDependencies: { cf: "latest" },
			}),
		});
		process.chdir(join("apps", "web"));

		await runCf(["self-update", "1.2.4", "--dry-run"]);

		expect(preview()).toMatchObject({
			cwd: process.cwd(),
			command: ["yarn", "add", "cf@1.2.4", "--optional", "--exact"],
		});
	});

	it("names a malformed project manifest from a subdirectory", async () => {
		await mockLocalInstall({ "package.json": "{" });
		const manifest = join(process.cwd(), "package.json");
		await mkdir("src");
		process.chdir("src");

		const result = runCf(["self-update"]);
		await expect(result).rejects.toThrow(manifest);
		await expect(result).rejects.toThrow("Fix the file or update cf manually.");
		expect(x).not.toHaveBeenCalled();
		expect(spawn).not.toHaveBeenCalled();
	});

	it.each([
		{
			manager: "npm",
			output: (root: string) => join(root, "node_modules"),
			args: ["install", "--global"],
		},
		{
			manager: "pnpm",
			output: (root: string) => `${root}\n${join(root, "node_modules", "cf")}`,
			args: ["add", "--global"],
		},
		{
			manager: "yarn",
			output: (root: string) => root,
			args: ["global", "add"],
		},
		{
			manager: "bun",
			output: (root: string) => `${root} node_modules (1)\n└── cf@1.2.3`,
			args: ["add", "--global"],
		},
	])(
		"verifies a global $manager install matches the running copy",
		async ({ manager, output, args }) => {
			await seed({
				"global install/node_modules/cf/package.json": installedPackage,
				"global install/package.json": JSON.stringify({
					dependencies: { cf: "1.2.3" },
				}),
			});
			const root = join(process.cwd(), "global install");
			vi.mocked(findOwnPackageJson).mockReturnValue(
				join(root, "node_modules", "cf", "package.json")
			);
			vi.mocked(x).mockImplementation((name) =>
				name === manager ? probeResult(output(root), 0) : probeResult("", 1)
			);
			await expect(
				runCf(["self-update", "1.2.4", "--dry-run"], {
					npm_config_user_agent: "npm/11.0.0",
				})
			).resolves.toEqual({ exitCode: 0 });

			expect(preview()).toEqual({
				dryRun: true,
				scope: "global",
				cwd: tmpdir(),
				command: [manager, ...args, "cf@1.2.4"],
			});
			expect(spawn).not.toHaveBeenCalled();
			expect(x).toHaveBeenCalledWith(
				manager,
				expect.any(Array),
				expect.objectContaining({
					nodeOptions: expect.objectContaining({ cwd: tmpdir() }),
				})
			);
		}
	);

	it("uses pnpm's global latest selector for a standalone install", async () => {
		const root = join(process.cwd(), "global");
		const install = join(root, "node_modules", "cf");
		await seed({
			"global/node_modules/cf/package.json": installedPackage,
			"global/package.json": JSON.stringify({ dependencies: { cf: "1.2.3" } }),
		});
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(install, "package.json")
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "pnpm"
				? probeResult(`${root}\n${install}`, 0)
				: probeResult("", 1)
		);

		await runCf(["self-update", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["pnpm", "update", "--global", "--latest", "cf"],
		});
	});

	const vpInstallId = "97da9e35-a49d-465e-9aae-2df784be832f";

	async function mockVpInstall(prefix: string, listedInstallId: string) {
		const install = join(prefix, "cf");
		await seed({ [join(install, "package.json")]: installedPackage });
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(process.cwd(), install, "package.json")
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "vp"
				? probeResult(
						JSON.stringify([
							{ name: "cf", version: "1.2.3", installId: listedInstallId },
							{ name: "typescript", version: "5.0.0", installId: "" },
						]),
						0
					)
				: probeResult("", 1)
		);
	}

	it.each([
		["Unix", join("vp", "packages", "cf", vpInstallId, "lib", "node_modules")],
		["Windows", join("vp", "packages", "cf", vpInstallId, "node_modules")],
		[
			"legacy suffixed",
			join("vp", "packages", `cf#${vpInstallId}`, "lib", "node_modules"),
		],
		["legacy unversioned", join("vp", "packages", "cf", "lib", "node_modules")],
	])(
		"verifies a global Vite+ install in the %s layout",
		async (layout, prefix) => {
			const listedInstallId = layout.startsWith("legacy")
				? layout === "legacy suffixed"
					? `#${vpInstallId}`
					: ""
				: vpInstallId;
			await mockVpInstall(prefix, listedInstallId);

			await runCf(["self-update", "1.2.4", "--dry-run"]);

			expect(preview()).toEqual({
				dryRun: true,
				scope: "global",
				cwd: tmpdir(),
				command: ["vp", "add", "--global", "cf@1.2.4"],
			});
			expect(x).toHaveBeenCalledWith(
				"vp",
				["list", "--global", "--json"],
				expect.any(Object)
			);
			expect(spawn).not.toHaveBeenCalled();
		}
	);

	it("verifies a global Vite+ install from a Windows path on any OS", async () => {
		const manifest = `C:\\Users\\me\\AppData\\Local\\vite-plus\\packages\\cf\\${vpInstallId}\\node_modules\\cf\\package.json`;
		vi.mocked(findOwnPackageJson).mockReturnValue(manifest);
		// realpath would reject this made-up path, so return it unchanged.
		vi.mocked(realpath).mockImplementation(async (path) =>
			path === manifest ? manifest : realpathActual(path)
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "vp"
				? probeResult(
						JSON.stringify([
							{ name: "cf", version: "1.2.3", installId: vpInstallId },
						]),
						0
					)
				: probeResult("", 1)
		);

		await runCf(["self-update", "1.2.4", "--dry-run"]);

		expect(preview()).toMatchObject({
			command: ["vp", "add", "--global", "cf@1.2.4"],
		});
	});

	it("drops a pinned Vite+ version spec when updating to latest", async () => {
		await mockVpInstall(
			join("vp", "packages", "cf", vpInstallId, "lib", "node_modules"),
			vpInstallId
		);
		const vpProbe = vi.mocked(x).getMockImplementation();
		vi.mocked(x).mockImplementation((name, args, options) => {
			if (args?.includes("view")) {
				return probeResult(JSON.stringify({ version: "1.2.4" }), 0);
			}
			if (name === "vp" && args?.[0] === "env") {
				return probeResult(JSON.stringify({ node: { version: "24.22.1" } }), 0);
			}
			return vpProbe!(name, args, options);
		});

		await runCf(["self-update", "--dry-run"]);

		// Like `vp update --latest`, adding a release tag clears the pin.
		expect(preview()).toMatchObject({
			command: ["vp", "add", "--global", "--node", "24.22.1", "cf@latest"],
		});
	});

	describe("when the latest release does not support the running Node.js", () => {
		// Issue #1031: `vp update --global --latest cf` falls back to an older
		// release whose `engines.node` fits, so cf must not delegate the choice.
		beforeEach(async () => {
			await mockVpInstall(
				join("vp", "packages", "cf", vpInstallId, "lib", "node_modules"),
				vpInstallId
			);
			const vpProbe = vi.mocked(x).getMockImplementation();
			vi.mocked(x).mockImplementation((name, args, options) =>
				args?.includes("view")
					? probeResult(
							JSON.stringify({
								version: "1.3.0",
								engines: { node: ">=999.0.0" },
							}),
							0
						)
					: vpProbe!(name, args, options)
			);
			mockUpdateExit(0, null);
		});

		it("does not run a Vite+ update that could install an older release", async () => {
			await expect(runCf(["self-update"])).rejects.toThrow(/Node\.js/);

			expect(spawn).not.toHaveBeenCalled();
		});

		it("reports the incompatibility on a dry run", async () => {
			await expect(runCf(["self-update", "--dry-run"])).rejects.toThrow(
				/Node\.js/
			);
		});
	});

	it("does not update a Vite+ install that vp does not report", async () => {
		await mockVpInstall(
			join("vp", "packages", "cf", vpInstallId, "lib", "node_modules"),
			"0f8fad5b-d9cb-469f-a165-70867728950e"
		);

		await expect(runCf(["self-update"])).rejects.toThrow(
			"Could not identify the package manager"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("refuses to update a shared pnpm global install group", async () => {
		const root = join(process.cwd(), "global");
		const install = join(root, "node_modules", "cf");
		await seed({
			"global/node_modules/cf/package.json": installedPackage,
			"global/package.json": JSON.stringify({
				dependencies: { cf: "1.2.3", wrangler: "4.0.0" },
			}),
		});
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(install, "package.json")
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "pnpm"
				? probeResult(`${root}\n${install}`, 0)
				: probeResult("", 1)
		);

		await expect(runCf(["self-update"])).rejects.toThrow(
			"own pnpm global install group"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it.each(["{", ""])(
		"names a malformed pnpm global group manifest (%j)",
		async (content) => {
			const root = join(process.cwd(), "global");
			const install = join(root, "node_modules", "cf");
			await seed({
				"global/node_modules/cf/package.json": installedPackage,
				"global/package.json": content,
			});
			vi.mocked(findOwnPackageJson).mockReturnValue(
				join(install, "package.json")
			);
			vi.mocked(x).mockImplementation((name) =>
				name === "pnpm"
					? probeResult(`${root}\n${install}`, 0)
					: probeResult("", 1)
			);

			await expect(runCf(["self-update"])).rejects.toThrow(
				`cf self-update could not parse ${join(root, "package.json")} as JSON. Fix the file or update cf manually.`
			);
			expect(spawn).not.toHaveBeenCalled();
		}
	);

	it("does not update a different global installation", async () => {
		await seed({
			"elsewhere/cf/package.json": installedPackage,
			"global/node_modules/cf/package.json": installedPackage,
		});
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(process.cwd(), "elsewhere", "cf", "package.json")
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "npm"
				? probeResult(join(process.cwd(), "global", "node_modules"), 0)
				: probeResult("", 1)
		);

		await expect(runCf(["self-update"])).rejects.toThrow(
			"Could not identify the package manager"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("refuses to update when multiple global managers match", async () => {
		await seed({ "global/node_modules/cf/package.json": installedPackage });
		const root = join(process.cwd(), "global");
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(root, "node_modules", "cf", "package.json")
		);
		vi.mocked(x).mockImplementation((name) =>
			name === "npm"
				? probeResult(join(root, "node_modules"), 0)
				: probeResult(root, 0)
		);

		await expect(runCf(["self-update"])).rejects.toThrow(
			"More than one package manager"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("does not rewrite a non-registry dependency", async () => {
		await mockLocalInstall({
			"package.json": JSON.stringify({
				dependencies: { cf: "https://pkg.pr.new/cf@123" },
			}),
		});

		await expect(runCf(["self-update"])).rejects.toThrow(
			"non-registry cf dependency"
		);
		expect(spawn).not.toHaveBeenCalled();
	});

	it("does not probe or install for one-shot runs", async () => {
		vi.mocked(findOwnPackageJson).mockReturnValue(
			join(process.cwd(), "_npx", "node_modules", "cf", "package.json")
		);

		await expect(runCf(["self-update"])).rejects.toThrow(
			"no persistent cf installation"
		);
		expect(x).not.toHaveBeenCalled();
		expect(spawn).not.toHaveBeenCalled();
	});

	it("rejects a URL as an update target before looking for an install", async () => {
		await expect(
			runCf(["self-update", "https://example.com/cf.tgz", "--dry-run"])
		).rejects.toThrow("Specify a release tag or an exact version");
		expect(findOwnPackageJson).not.toHaveBeenCalled();
	});

	it("forwards package manager output to stderr and preserves its exit status", async () => {
		await mockLocalInstall({
			"bun.lock": "",
			".env": "CLOUDFLARE_API_TOKEN=should-not-be-inherited\n",
		});
		mockUpdateExit(42, null);
		let childToken: string | undefined;
		vi.mocked(spawn).mockImplementationOnce(() => {
			childToken = process.env.CLOUDFLARE_API_TOKEN;
			return {} as ChildProcess;
		});

		await expect(
			runCf(["self-update", "--quiet"], { CLOUDFLARE_API_TOKEN: undefined })
		).resolves.toEqual({ exitCode: 42 });

		const isPosix = process.platform !== "win32";
		expect(spawn).toHaveBeenCalledWith(
			expect.any(String),
			expect.any(Array),
			expect.objectContaining({
				cwd: process.cwd(),
				detached: isPosix,
				stdio: [isPosix ? "ignore" : "inherit", process.stderr, "inherit"],
			})
		);
		expect(createChildProcessController).toHaveBeenCalledWith(
			expect.anything(),
			{
				forwardSignals: true,
				processGroup: isPosix,
				forceKillAfterMs: null,
				forceKillOnRepeat: false,
				onInterrupt: expect.any(Function),
			}
		);
		expect(childToken).toBeUndefined();
		expect(std.out).toBe("");
		expect(std.err).toContain("bun add cf@latest --dev");
	});
	it("shows a manual reinstall hint when interrupted by SIGINT", async () => {
		await mockLocalInstall({ "package-lock.json": "{}" });
		mockUpdateExit(null, "SIGINT");

		await expect(runCf(["self-update"])).resolves.toEqual({ exitCode: 130 });

		expect(std.err).toContain("The update was interrupted");
		expect(std.err).toContain("npm install cf@latest --save-dev");
	});

	it("keeps inherited stdin and disables process-group isolation on Windows", async () => {
		const platform = vi
			.spyOn(process, "platform", "get")
			.mockReturnValue("win32");
		try {
			await mockLocalInstall({ "bun.lock": "" });
			mockUpdateExit(0, null);

			await expect(runCf(["self-update"])).resolves.toEqual({ exitCode: 0 });

			expect(spawn).toHaveBeenCalledWith(
				expect.any(String),
				expect.any(Array),
				expect.objectContaining({
					detached: false,
					stdio: ["inherit", process.stderr, "inherit"],
				})
			);
			expect(createChildProcessController).toHaveBeenCalledWith(
				expect.anything(),
				{
					forwardSignals: true,
					processGroup: false,
					forceKillAfterMs: null,
					forceKillOnRepeat: false,
					onInterrupt: expect.any(Function),
				}
			);
		} finally {
			platform.mockRestore();
		}
	});

	it("supports cf self-upgrade as a hidden alias without dotenv leakage", async () => {
		await mockLocalInstall({
			"package-lock.json": "{}",
			".env": "CLOUDFLARE_API_TOKEN=should-not-be-inherited\n",
		});
		mockUpdateExit(0, null);
		let childToken: string | undefined;
		vi.mocked(spawn).mockImplementationOnce(() => {
			childToken = process.env.CLOUDFLARE_API_TOKEN;
			return {} as ChildProcess;
		});

		await expect(
			runCf(["self-upgrade", "1.2.4"], { CLOUDFLARE_API_TOKEN: undefined })
		).resolves.toEqual({ exitCode: 0 });

		expect(spawn).toHaveBeenCalledWith(
			expect.any(String),
			expect.arrayContaining(["install", "cf@1.2.4", "--save-dev"]),
			expect.any(Object)
		);
		expect(childToken).toBeUndefined();
		expect(std.err).not.toContain("is an alias for");
	});

	it("keeps cf update as a hidden compatibility alias with a notice", async () => {
		await mockLocalInstall({
			"package-lock.json": "{}",
			".env": "CLOUDFLARE_API_TOKEN=should-not-be-inherited\n",
		});

		await expect(
			runCf(["update", "--dry-run"], { CLOUDFLARE_API_TOKEN: undefined })
		).resolves.toEqual({ exitCode: 0 });

		expect(preview()).toMatchObject({
			dryRun: true,
			command: ["npm", "install", "cf@latest", "--save-dev"],
		});
		expect(std.err).toContain("cf update is an alias for cf self-update.");
	});

	it("suppresses the cf update alias notice with --quiet", async () => {
		await mockLocalInstall({ "package-lock.json": "{}" });

		await expect(runCf(["update", "--dry-run", "--quiet"])).resolves.toEqual({
			exitCode: 0,
		});

		expect(std.err).toBe("");
	});
});
