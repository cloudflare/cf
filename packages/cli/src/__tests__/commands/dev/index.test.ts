import { existsSync, readFileSync } from "node:fs";
import { delimiter, dirname, resolve } from "node:path";
import * as clack from "@clack/prompts";
import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { x } from "tinyexec";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	normalizeProjectCommandExit,
	runProjectCommand,
	shouldRelayProjectCommandSignal,
} from "../../../lib/autoconfig.js";
import * as dialog from "../../../lib/dialog.js";
import { makeExecutable, nodeScript } from "../../helpers/executable.js";
import { runCf } from "../../helpers/run-cf.js";

vi.mock("tinyexec", { spy: true });
vi.mock("../../../lib/interactive.js", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	isAgenticOrNonInteractive: () => false,
}));

/**
 * Integration tests for `cf dev`. We drive the command through
 * `runCf(["dev", ...])` so the full yargs → handler → discover →
 * spawn pipeline is exercised end-to-end, just inside the same
 * process.
 *
 * Each test sets up a tmp project (manifests + optional fake
 * `node_modules/<impl>/bin/<impl-binary>` fixture), invokes the command, and
 * asserts on:
 *   - the exit code
 *   - the captured stderr / stdout
 *
 * `mockConsoleMethods()` captures `console.log` / `console.error` so
 * we can assert against `std.err` / `std.out`. `runInTempDir()`
 * creates a fresh cwd per test.
 */
describe("cf dev", () => {
	runInTempDir();
	const std = mockConsoleMethods();
	afterEach(() => vi.restoreAllMocks());

	it.each(["dev", "build"])(
		"keeps unsupported project setup blocked before %s delegation",
		async (command) => {
			await seed({
				"package.json": JSON.stringify({
					dependencies: {
						"@shopify/hydrogen": "2",
						"@cloudflare/vite-plugin": "^2.0.0",
					},
				}),
				"public/index.html": "<h1>Hydrogen</h1>",
			});
			vi.mocked(x).mockClear();

			await expect(runCf([command])).rejects.toThrow(
				'The detected framework ("Hydrogen") cannot be automatically configured.'
			);
			expect(x).not.toHaveBeenCalled();
		}
	);

	it("does not start the Wrangler delegate when migration is declined", async () => {
		await seed({
			"package.json": JSON.stringify({
				devDependencies: { wrangler: "^4.168.0" },
			}),
			"wrangler.jsonc": JSON.stringify({
				name: "legacy-worker",
				main: "worker.js",
				compatibility_date: "2026-08-15",
			}),
			"worker.js": 'export default { fetch: () => new Response("ok") };',
			"node_modules/wrangler/package.json": JSON.stringify({
				name: "wrangler",
				version: "4.168.0",
			}),
			"node_modules/wrangler/bin/cf-wrangler.js": nodeScript(""),
		});
		makeExecutable("node_modules/wrangler/bin/cf-wrangler.js");
		const confirm = vi.spyOn(dialog, "confirm").mockResolvedValue(false);
		vi.mocked(x).mockClear();

		await expect(runCf(["dev"])).rejects.toThrow(
			"cf can't run this project until its Wrangler config is migrated"
		);
		expect(confirm).toHaveBeenCalledWith(
			expect.stringContaining("A Wrangler config was found"),
			expect.objectContaining({ defaultValue: true })
		);
		expect(confirm.mock.lastCall?.[1].onNonInteractive()).toBe(false);
		expect(x).not.toHaveBeenCalled();
	});

	it.each([
		undefined,
		"export default { plugins: [] };",
		"export default vite.defineConfig({ plugins: [cloudflare()].filter(Boolean) });",
	])(
		"runs Vite with a custom config without inspecting the default: %s",
		async (config) => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
				}),
				"cloudflare.config.ts": "export default {};",
				...(config === undefined ? {} : { "vite.config.ts": config }),
				"vite.custom.ts": "export { default } from './shared-config';",
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					version: "2.0.0",
				}),
				"node_modules/vite/package.json": JSON.stringify({
					bin: { vite: "cli.js" },
				}),
				"node_modules/vite/cli.js": nodeScript(
					'require("node:fs").writeFileSync("argv.json", JSON.stringify(process.argv.slice(2)));'
				),
			});
			makeExecutable("node_modules/vite/cli.js");
			const result = await runCf(["dev", "--", "--config", "vite.custom.ts"]);
			expect(result.exitCode).toBe(0);
			expect(JSON.parse(readFileSync("argv.json", "utf8"))).toEqual([
				"dev",
				"--config",
				"vite.custom.ts",
			]);
		}
	);

	it.each([
		{ vitePlus: false, version: "2.0.0" },
		{ vitePlus: true, version: "2.0.0" },
		{ vitePlus: false, version: "2.0.0-rc.0" },
		{ vitePlus: false, version: "2.0.0-beta.v.17" },
		{ vitePlus: true, version: "2.0.0-beta.v.17" },
	])(
		"checks and runs hoisted workspace tools (Vite+: $vitePlus, plugin: $version)",
		async ({ vitePlus, version }) => {
			const tool = vitePlus ? "vite-plus" : "vite";
			const binary = vitePlus ? "vp" : "vite";
			await seed({
				"package.json": JSON.stringify({
					name: "workspace",
					workspaces: ["apps/*"],
				}),
				"apps/site/package.json": JSON.stringify({
					name: "site",
					devDependencies: {
						"@cloudflare/vite-plugin": "^2.0.0",
						...(vitePlus ? { "vite-plus": "1.5.0" } : {}),
					},
				}),
				"apps/site/cloudflare.config.ts": "export default {};",
				"apps/site/vite.config.ts": `import { cloudflare } from '@cloudflare/vite-plugin'; export default { plugins: [cloudflare()] };`,
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					version,
				}),
				[`node_modules/${tool}/package.json`]: JSON.stringify({
					bin: { [binary]: "cli.js" },
				}),
				[`node_modules/.bin/${binary}`]: nodeScript(
					`require("../${tool}/cli.js");`
				),
				[`node_modules/${tool}/cli.js`]: nodeScript(
					'require("node:fs").writeFileSync("argv.json", JSON.stringify(process.argv.slice(2)));'
				),
			});
			makeExecutable(`node_modules/${tool}/cli.js`);
			makeExecutable(`node_modules/.bin/${binary}`, { npmBin: true });
			process.chdir(resolve("apps/site"));
			const run = runCf(["dev", "--profile", "work", "--mode", "staging"]);
			if (version !== "2.0.0") {
				await expect(run).rejects.toThrow(
					"cf requires @cloudflare/vite-plugin ^2.0.0"
				);
				expect(existsSync("argv.json")).toBe(false);
				return;
			}
			const result = await run;
			expect(result.exitCode).toBe(0);
			expect(JSON.parse(readFileSync("argv.json", "utf8"))).toEqual([
				"dev",
				"--mode",
				"staging",
			]);
		}
	);

	it("runs a Wrangler delegate hoisted to the workspace root", async () => {
		await seed({
			"package.json": JSON.stringify({
				name: "workspace",
				workspaces: ["apps/*"],
			}),
			"apps/worker/package.json": JSON.stringify({
				name: "worker",
				devDependencies: { wrangler: "^4.163.0" },
			}),
			"apps/worker/cloudflare.config.ts": "export default {};",
			"node_modules/wrangler/package.json": JSON.stringify({
				name: "wrangler",
				version: "4.163.0",
			}),
			"node_modules/wrangler/bin/cf-wrangler.js": nodeScript(
				'require("node:fs").writeFileSync("argv.json", JSON.stringify(process.argv.slice(2)));'
			),
		});
		makeExecutable("node_modules/wrangler/bin/cf-wrangler.js");
		process.chdir(resolve("apps/worker"));

		const result = await runCf(["dev"]);

		expect(result.exitCode).toBe(0);
		expect(JSON.parse(readFileSync("argv.json", "utf8"))).toEqual(["dev"]);
	});

	describe("no impl declared", () => {
		it("errors with install hints and exits 1 when no manifest exists", async () => {
			const result = await runCf(["dev"]);

			expect(result.exitCode).toBe(1);
			expect(std.err).toMatch(/No Cloudflare dev server is installed/);
			// Should list every known impl as an install option.
			expect(std.err).toMatch(/@cloudflare\/vite-plugin/);
			expect(std.err).toMatch(/wrangler/);
			// And surface install commands.
			expect(std.err).toMatch(/npm install --save-dev/);
			expect(unframe(std.err)).toContain(
				"npm install --save-dev @cloudflare/vite-plugin@^2.0.0 vite"
			);
		});

		it("errors with install hints when package.json declares nothing relevant", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "some-unrelated": "^1.0.0" },
				}),
			});

			const result = await runCf(["dev"]);
			expect(result.exitCode).toBe(1);
			expect(std.err).toMatch(/No Cloudflare dev server is installed/);
		});
	});

	describe("multiple impls declared", () => {
		it("does not treat wrangler fallback as a second impl", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					devDependencies: {
						"@cloudflare/vite-plugin": "^2.0.0",
						wrangler: "^4.0.0",
					},
				}),
			});

			await expect(runCf(["dev"])).rejects.toThrow("is not installed");
			expect(std.err).not.toMatch(/Multiple Cloudflare dev-server/);
			expect(unframe(std.err)).toMatch(
				/@cloudflare\/vite-plugin .* is not installed/
			);
		});
	});

	describe("declared but not installed", () => {
		it("surfaces an install hint specific to the declared impl", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
				}),
				// No node_modules: declared but not installed.
			});

			await expect(runCf(["dev"])).rejects.toThrow("is not installed");
			expect(unframe(std.err)).toMatch(
				/@cloudflare\/vite-plugin .* is not installed/
			);
			expect(unframe(std.err)).toMatch(
				/npm install --save-dev @cloudflare\/vite-plugin@\^2\.0\.0/
			);
		});

		it("surfaces a Vite install hint when the plugin is installed without Vite", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "2.0.0",
				}),
			});

			await expect(runCf(["dev"])).rejects.toThrow(
				"executable could not be found"
			);
			expect(unframe(std.err)).toMatch(/vite executable could not be found/);
			expect(unframe(std.err)).toMatch(
				/npm install --save-dev @cloudflare\/vite-plugin@\^2\.0\.0 vite/
			);
			expect(unframe(std.err)).toMatch(/@cloudflare\/vite-plugin \^2\.0\.0/);
			expect(unframe(std.err)).toContain("cf dev");
			expect(unframe(std.err)).toContain("cf build");
			expect(unframe(std.err)).toContain("cf deploy");
			expect(unframe(std.err)).toContain("cf previews deploy");
			expect(unframe(std.err)).not.toMatch(
				/@cloudflare\/vite-plugin .* is not installed/
			);
		});

		it("surfaces the wrangler minimum version when the delegate is missing", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.101.0" },
				}),
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.101.0",
				}),
			});

			const result = await runCf(["dev"]);
			expect(result.exitCode).toBe(1);
			expect(unframe(std.err)).toMatch(/does not include the cf delegate/);
			expect(std.err).toMatch(/wrangler@4\.163\.0 or newer/);
			expect(unframe(std.err)).not.toMatch(/wrangler .* is not installed/);
		});
	});

	describe.each([
		{
			name: "@cloudflare/vite-plugin",
			version: "2.0.0-beta.v.12",
			minimum: "^2.0.0",
			executable: "node_modules/vite/bin/vite.js",
			vite: true,
			install: "npm install --save-dev @cloudflare/vite-plugin@^2.0.0",
		},
		{
			name: "wrangler",
			version: "4.160.1",
			minimum: "4.163.0",
			executable: "node_modules/wrangler/bin/cf-wrangler.js",
			vite: false,
			install: "npm install --save-dev wrangler@latest",
		},
	])(
		"$name profile compatibility",
		({ name, version, minimum, executable, vite, install }) => {
			it.each([
				{ command: "dev", profile: undefined },
				{ command: "dev", profile: "work" },
				{ command: "build", profile: undefined },
				{ command: "build", profile: "work" },
			])(
				"rejects $command with profile $profile before starting an older tool",
				async ({ command, profile }) => {
					await seed({
						"package.json": JSON.stringify({
							devDependencies: { [name]: version },
						}),
						[`node_modules/${name}/package.json`]: JSON.stringify({
							name,
							version,
						}),
						[executable]: nodeScript(
							'require("node:fs").writeFileSync("delegate-started.out", "started");'
						),
						...(vite
							? {
									"cloudflare.config.ts": "export default {};",
									"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
									"node_modules/vite/package.json": JSON.stringify({
										name: "vite",
										version: "8.1.0",
										bin: { vite: "bin/vite.js" },
									}),
								}
							: {}),
					});
					makeExecutable(executable);

					const run = runCf([
						command,
						...(profile ? ["--profile", profile] : []),
					]);
					if (vite) {
						await expect(run).rejects.toThrow(minimum);
					} else {
						expect((await run).exitCode).toBe(1);
					}
					expect(unframe(std.err)).toContain(`${name}@${version} is installed`);
					expect(unframe(std.err)).toContain(minimum);
					expect(unframe(std.err)).toContain(install);
					expect(existsSync("delegate-started.out")).toBe(false);
				}
			);
		}
	);

	describe.each([
		{
			name: "@cloudflare/vite-plugin",
			version: "2.0.0",
			executable: "node_modules/vite/bin/vite.js",
			vite: true,
		},
		{
			name: "wrangler",
			version: "4.163.0",
			executable: "node_modules/wrangler/bin/cf-wrangler.js",
			vite: false,
		},
	])("$name auth profiles", ({ name, version, executable, vite }) => {
		it.each([
			{ profile: "work", inherited: "personal", expected: "work" },
			{ profile: "default", inherited: "work", expected: "default" },
			{ profile: undefined, inherited: "work", expected: "work" },
			{ profile: undefined, inherited: undefined, expected: null },
		])(
			"passes profile $profile with inherited profile $inherited through the environment",
			async ({ profile, inherited, expected }) => {
				await seed({
					"package.json": JSON.stringify({
						devDependencies: { [name]: version },
					}),
					[`node_modules/${name}/package.json`]: JSON.stringify({
						name,
						version,
					}),
					[executable]: nodeScript(
						'require("node:fs").writeFileSync("profile.out", JSON.stringify({ argv: process.argv.slice(2), profile: process.env.CLOUDFLARE_AUTH_PROFILE ?? null, cfAuth: process.env.CLOUDFLARE_CF_AUTH ?? null }));'
					),
					...(vite
						? {
								"cloudflare.config.ts": "export default {};",
								"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
								"node_modules/vite/package.json": JSON.stringify({
									name: "vite",
									version: "8.1.0",
									bin: { vite: "bin/vite.js" },
								}),
							}
						: {}),
				});
				makeExecutable(executable);

				const result = await runCf(
					["dev", ...(profile ? ["--profile", profile] : []), "--port", "3000"],
					{ CLOUDFLARE_AUTH_PROFILE: inherited }
				);

				expect(result.exitCode).toBe(0);
				expect(JSON.parse(readFileSync("profile.out", "utf8"))).toEqual({
					argv: ["dev", "--port", "3000"],
					profile: expected,
					cfAuth: vite ? "true" : null,
				});
				expect(process.env.CLOUDFLARE_AUTH_PROFILE).toBe(inherited);
			}
		);
	});

	describe("happy path", () => {
		it("rejects an installed Vite plugin v1", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "1.61.0" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "1.61.0",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript("process.exit(0);"),
			});
			makeExecutable("node_modules/vite/bin/vite.js");

			await expect(runCf(["dev"])).rejects.toThrow(
				"cf requires @cloudflare/vite-plugin ^2.0.0"
			);

			expect(unframe(std.err)).toMatch(/@cloudflare\/vite-plugin \^2\.0\.0/);
			expect(std.err).toMatch(/@cloudflare\/vite-plugin@1\.61\.0 is installed/);
			expect(unframe(std.err)).toContain("cf dev");
			expect(unframe(std.err)).toContain("cf build");
			expect(unframe(std.err)).toContain("cf deploy");
			expect(unframe(std.err)).toContain("cf previews deploy");
		});

		it("runs the detected framework dev command", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					name: "astro-project",
					dependencies: { astro: "^5.0.0" },
				}),
				"package-lock.json": "{}",
				"node_modules/astro/package.json": JSON.stringify({
					name: "astro",
					version: "5.0.0",
				}),
				"node_modules/.bin/astro": nodeScript(
					'require("node:fs").writeFileSync("astro-argv.out", process.argv.slice(2).join("\\n") + "\\n");'
				),
			});
			makeExecutable("node_modules/.bin/astro", { npmBin: true });

			const result = await runCf(["dev", "--mode", "staging"]);

			expect(result.exitCode).toBe(0);
			expect(
				readFileSync(resolve(process.cwd(), "astro-argv.out"), "utf8")
					.trim()
					.split("\n")
			).toEqual(["dev", "--mode", "staging"]);
			// The dev server owns the terminal, stdout included.
			expect(vi.mocked(x).mock.lastCall?.[2]?.nodeOptions?.stdio).toEqual([
				"inherit",
				"inherit",
				"inherit",
			]);
		});

		it.each([
			{
				label: "port and host",
				args: ["--port", "8787", "--host", "127.0.0.1"],
				expected: ["--port", "8787", "--host", "127.0.0.1"],
			},
			{
				label: "equals-form options",
				args: ["--port=8788", "--host=::1"],
				expected: ["--port=8788", "--host=::1"],
			},
			{
				label: "host without an address",
				args: ["--host"],
				expected: ["--host"],
			},
			{
				label: "numeric-looking values",
				args: ["--port", "08080", "--id", "9007199254740993", "1e3"],
				expected: ["--port", "08080", "--id", "9007199254740993", "1e3"],
			},
			{
				label: "arguments after the separator",
				args: ["--", "--port", "8789", "--config", "vite config & extra.ts"],
				expected: ["--port", "8789", "--config", "vite config & extra.ts"],
			},
		])(
			"forwards $label to the detected Vite command",
			async ({ args, expected }) => {
				await seed({
					"cloudflare.config.ts": "export default {};",
					"vite.config.ts": `import { cloudflare } from '@cloudflare/vite-plugin'; export default { plugins: [cloudflare()] };`,
					"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
						version: "2.0.0",
					}),
					"package.json": JSON.stringify({
						name: "vite-project",
						devDependencies: {
							vite: "^7.0.0",
							"@cloudflare/vite-plugin": "^2.0.0",
						},
					}),
					"package-lock.json": "{}",
					"node_modules/vite/package.json": JSON.stringify({
						name: "vite",
						version: "7.0.0",
						bin: { vite: "cli.js" },
					}),
					"node_modules/vite/cli.js": nodeScript(
						'require("node:fs").writeFileSync("vite-argv.json", JSON.stringify(process.argv.slice(2)));'
					),
					"node_modules/.bin/vite": nodeScript('require("../vite/cli.js");'),
				});
				makeExecutable("node_modules/.bin/vite", { npmBin: true });

				const result = await runCf(["dev", "--mode", "staging", ...args]);

				expect(result.exitCode).toBe(0);
				expect(JSON.parse(readFileSync("vite-argv.json", "utf8"))).toEqual([
					"--mode",
					"staging",
					...expected,
				]);
			}
		);

		it.each([{ separator: [] }, { separator: ["--"] }])(
			"forwards arguments when Vite has a dev script with separator $separator",
			async ({ separator }) => {
				await seed({
					"cloudflare.config.ts": "export default {};",
					"package.json": JSON.stringify({
						name: "vite-project",
						scripts: { dev: "vite --clearScreen false" },
						devDependencies: { vite: "^7.0.0" },
					}),
					"package-lock.json": "{}",
					"node_modules/vite/package.json": JSON.stringify({
						name: "vite",
						version: "7.0.0",
					}),
					"node_modules/.bin/vite": nodeScript(
						'require("node:fs").writeFileSync("vite-argv.json", JSON.stringify(process.argv.slice(2)));'
					),
				});
				makeExecutable("node_modules/.bin/vite", { npmBin: true });

				const args = ["--port", "8787", "--host", "127.0.0.1"];
				const result = await runCf([
					"dev",
					"--mode",
					"staging",
					...separator,
					...args,
				]);

				expect(result.exitCode).toBe(0);
				expect(JSON.parse(readFileSync("vite-argv.json", "utf8"))).toEqual([
					"--mode",
					"staging",
					...args,
				]);
			}
		);

		it("runs Vite for a Next.js project with vinext installed", async () => {
			await seed({
				"package.json": JSON.stringify({
					name: "vinext-project",
					dependencies: {
						next: "^16.0.0",
						vinext: "^0.0.1",
					},
				}),
				"package-lock.json": "{}",
				"node_modules/next/package.json": JSON.stringify({
					name: "next",
					version: "16.0.0",
				}),
				"node_modules/vinext/package.json": JSON.stringify({
					name: "vinext",
					version: "0.0.1",
				}),
				"node_modules/.bin/vite": nodeScript(
					'require("node:fs").writeFileSync("vite-argv.out", [...process.argv.slice(2), process.env.CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT, process.env.CLOUDFLARE_AUTH_PROFILE].join("\\n") + "\\n");'
				),
			});
			makeExecutable("node_modules/.bin/vite", { npmBin: true });

			const result = await runCf(
				[
					"dev",
					"--mode",
					"staging",
					"--port",
					"8790",
					"--host",
					"127.0.0.1",
					"--profile",
					"work",
				],
				{ CLOUDFLARE_AUTH_PROFILE: "personal" }
			);

			expect(result.exitCode).toBe(0);
			expect(
				readFileSync(resolve(process.cwd(), "vite-argv.out"), "utf8")
					.trim()
					.split("\n")
			).toEqual([
				"dev",
				"--mode",
				"staging",
				"--port",
				"8790",
				"--host",
				"127.0.0.1",
				"true",
				"work",
			]);
			expect(process.env.CLOUDFLARE_AUTH_PROFILE).toBe("personal");
		});

		it("does not treat an undeclared vinext installation (installed but not present in the project's manifest) as a vinext project", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					name: "next-project",
					dependencies: { next: "^16.0.0" },
				}),
				"package-lock.json": "{}",
				"node_modules/next/package.json": JSON.stringify({
					name: "next",
					version: "16.0.0",
				}),
				"node_modules/vinext/package.json": JSON.stringify({
					name: "vinext",
					version: "0.0.1",
				}),
				"node_modules/.bin/next": nodeScript(
					'require("node:fs").writeFileSync("selected-command.out", "next");'
				),
			});
			makeExecutable("node_modules/.bin/next", { npmBin: true });

			const result = await runCf(["dev"]);

			expect(result.exitCode).toBe(0);
			expect(
				readFileSync(resolve(process.cwd(), "selected-command.out"), "utf8")
			).toBe("next");
		});

		async function seedAngularApp() {
			const angularJson = JSON.stringify({
				projects: {
					store: {
						projectType: "application",
						architect: {
							build: {
								builder: "@angular/build:application",
								options: { browser: "src/main.ts" },
							},
						},
					},
				},
			});
			await seed({
				"angular.json": angularJson,
				"package.json": JSON.stringify({
					name: "store-worker",
					dependencies: { "@angular/core": "^22.0.0" },
					devDependencies: { "@angular/cli": "^22.0.0", cf: "^1.0.0" },
					scripts: { start: "ng serve", build: "ng build" },
				}),
				"package-lock.json": "{}",
				"tsconfig.json": "{}",
				"node_modules/.bin/ng": nodeScript(`
					const fs = require("node:fs");
					const args = process.argv.slice(2);
					fs.writeFileSync("ng-args.json", JSON.stringify(args));
					if (args[0] === "build") {
						fs.mkdirSync("dist/store/browser", { recursive: true });
						fs.writeFileSync("dist/store/browser/index.html", "Angular");
						fs.writeFileSync("dist/store/3rdpartylicenses.txt", "licenses");
					}
				`),
			});
			makeExecutable("node_modules/.bin/ng", { npmBin: true });
			return angularJson;
		}

		it.each(["dev", "build"])(
			"rejects an Angular app with a Worker entrypoint before %s delegation",
			async (command) => {
				await seedAngularApp();
				await seed({
					"cloudflare.config.ts": `export default {
						worker: { name: "store", compatibilityDate: "2026-01-01", entrypoint: "src/index.ts" }
					};`,
				});
				await expect(runCf([command])).rejects.toThrow(
					"Your cloudflare.config.ts configures a Worker entrypoint or Containers, but cf can only run Angular projects as static sites. You can still use Wrangler to develop and deploy this project."
				);
				expect(existsSync("ng-args.json")).toBe(false);
			}
		);

		it("sets up a new Angular app, serves it with ng and builds only its browser assets", async () => {
			const angularJson = await seedAngularApp();
			expect(await runCf(["dev", "--port", "4314"])).toEqual({ exitCode: 0 });
			expect(JSON.parse(readFileSync("ng-args.json", "utf8"))).toEqual([
				"serve",
				"--port",
				"4314",
			]);
			expect(readFileSync("angular.json", "utf8")).toBe(angularJson);
			expect(existsSync("wrangler.config.ts")).toBe(false);

			expect(await runCf(["build"])).toEqual({ exitCode: 0 });
			expect(JSON.parse(readFileSync("ng-args.json", "utf8"))).toEqual([
				"build",
			]);
			const worker = ".cloudflare/output/v1/workers/default";
			expect(readFileSync(`${worker}/assets/index.html`, "utf8")).toBe(
				"Angular"
			);
			expect(existsSync(`${worker}/assets/3rdpartylicenses.txt`)).toBe(false);
			expect(
				JSON.parse(readFileSync(`${worker}/worker.config.json`, "utf8"))
			).toMatchObject({
				assets: { notFoundHandling: "single-page-application" },
			});
		});

		it.each([
			{
				name: "localized build",
				version: "22.0.0",
				options: { localize: true },
			},
			{
				name: "nested index on an older builder",
				version: "19.0.2",
				options: {
					index: { input: "src/index.html", output: "nested/index.html" },
				},
			},
		])(
			"does not set up Angular as a root SPA for a $name",
			async ({ version, options }) => {
				await seed({
					"package.json": JSON.stringify({
						name: "store-worker",
						dependencies: { "@angular/core": version },
						devDependencies: {
							"@angular/cli": version,
							"@angular/build": version,
							cf: "^1.0.0",
						},
					}),
					"node_modules/@angular/build/package.json": JSON.stringify({
						name: "@angular/build",
						version,
					}),
					"package-lock.json": "{}",
					"angular.json": JSON.stringify({
						projects: {
							store: {
								projectType: "application",
								architect: {
									build: {
										builder: "@angular/build:application",
										options: {
											browser: "src/main.ts",
											outputPath: { base: "site", browser: "client" },
											...options,
										},
									},
								},
							},
						},
					}),
					"src/index.html": "<app-root />",
				});

				await expect(runCf(["dev"])).rejects.toThrow("a root index.html");
				expect(existsSync("cloudflare.config.ts")).toBe(false);
			}
		);

		it("rejects mode when the detected framework does not support it", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					name: "angular-project",
					dependencies: {
						"@angular/cli": "^22.0.0",
						"@angular/core": "^22.0.0",
					},
				}),
				"package-lock.json": "{}",
				"node_modules/@angular/core/package.json": JSON.stringify({
					name: "@angular/core",
					version: "22.0.0",
				}),
			});

			await expect(runCf(["dev", "--mode", "staging"])).rejects.toThrow(
				"The detected command `ng serve` does not currently support `--mode`."
			);
		});

		it.each([false, true])(
			"inherits registry settings for a detected Vite dev command (configured: %s)",
			async (configured) => {
				const logMessage = vi
					.spyOn(clack.log, "message")
					.mockImplementation(() => {});
				const registryEnv = {
					CLOUDFLARE_DEV_REGISTRY_PATH: configured
						? "canonical registry"
						: undefined,
					CLOUDFLARE_REGISTRY_PATH: configured
						? "legacy cf registry"
						: undefined,
					WRANGLER_REGISTRY_PATH: configured ? "wrangler registry" : undefined,
					MINIFLARE_REGISTRY_PATH: configured
						? "legacy miniflare registry"
						: undefined,
				};
				for (const [name, value] of Object.entries(registryEnv)) {
					vi.stubEnv(name, value);
				}
				vi.stubEnv("DEBUG", "");
				await seed({
					"cloudflare.config.ts": "export default {};",
					"package.json": JSON.stringify({
						name: "vite-project",
						dependencies: { vite: "^7.0.0" },
					}),
					"package-lock.json": "{}",
					"node_modules/vite/package.json": JSON.stringify({
						name: "vite",
						version: "7.0.0",
					}),
					"node_modules/.bin/vite": nodeScript(
						`require("node:fs").writeFileSync("env.out", JSON.stringify(["CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT", ...${JSON.stringify(Object.keys(registryEnv))}].map(name => process.env[name])));`
					),
				});
				makeExecutable("node_modules/.bin/vite", { npmBin: true });

				const result = await runCf(["dev"]);

				expect(result.exitCode).toBe(0);
				expect(logMessage).toHaveBeenCalledWith("Delegating to vite", {
					output: process.stderr,
					spacing: 0,
				});
				expect(JSON.parse(readFileSync("env.out", "utf8"))).toEqual([
					"true",
					...Object.values(registryEnv).map((value) => value ?? null),
				]);
			}
		);

		it("formats delegation without environment overrides", async () => {
			const logMessage = vi
				.spyOn(clack.log, "message")
				.mockImplementation(() => {});

			expect(await runProjectCommand('node -e ""', process.cwd())).toEqual({
				exitCode: 0,
			});
			expect(logMessage).toHaveBeenCalledWith('Delegating to node -e ""', {
				output: process.stderr,
				spacing: 0,
			});
		});

		it("preserves quoted arguments containing spaces", async () => {
			expect(
				await runProjectCommand(
					`node -e "process.exit(process.argv[1] === 'hello world' ? 0 : 1)" "hello world"`,
					process.cwd()
				)
			).toEqual({ exitCode: 0 });
		});

		it("preserves PATH and environment overrides for project commands", async () => {
			await runProjectCommand(
				`node -e "require('node:fs').writeFileSync('command-env.json', JSON.stringify([process.env.PATH, process.env.CF_TEST_ENV]))"`,
				process.cwd(),
				{ env: { CF_TEST_ENV: "override" } }
			);

			expect(JSON.parse(readFileSync("command-env.json", "utf8"))).toEqual([
				process.env.PATH,
				"override",
			]);
		});

		it("uses explicit PATH overrides when preferring project executables", async () => {
			const pathKey = process.platform === "win32" ? "Path" : "PATH";
			const inheritedPath = [
				dirname(process.execPath),
				"explicit-path-override",
			].join(delimiter);
			await runProjectCommand(
				`node -e "require('node:fs').writeFileSync('path.out', process.env.PATH)"`,
				process.cwd(),
				{
					preferLocal: true,
					env: { [pathKey]: inheritedPath },
					output: "silent",
				}
			);
			expect(readFileSync("path.out", "utf8")).toBe(
				[resolve("node_modules/.bin"), inheritedPath].join(delimiter)
			);
		});

		it("resolves framework executables within the supplied workspace boundary", async () => {
			await seed({
				"node_modules/.bin/cf-local-framework": nodeScript(
					'require("node:fs").writeFileSync("command.out", process.argv.slice(2).join("\\n"));'
				),
				"packages/app/package.json": "{}",
			});
			makeExecutable("node_modules/.bin/cf-local-framework", { npmBin: true });
			const cwd = resolve("packages/app");

			expect(
				await runProjectCommand("cf-local-framework build", cwd, {
					preferLocal: true,
					nodeModulesPaths: [
						resolve(cwd, "node_modules"),
						resolve("node_modules"),
					],
					args: ["--mode", "staging"],
					output: "silent",
				})
			).toEqual({ exitCode: 0 });
			expect(readFileSync(resolve(cwd, "command.out"), "utf8")).toBe(
				"build\n--mode\nstaging"
			);
		});

		it("excludes unrelated parent binaries when preferring local tools", async () => {
			await seed({
				"node_modules/.bin/cf-parent-only": nodeScript(
					'require("node:fs").writeFileSync("unexpected.out", "started");'
				),
				"child/package.json": "{}",
			});
			makeExecutable("node_modules/.bin/cf-parent-only", { npmBin: true });
			const command = runProjectCommand(
				"cf-parent-only build",
				resolve("child"),
				{
					preferLocal: true,
					output: "silent",
				}
			);
			if (process.platform === "win32") {
				// The Windows shell reports a missing command through its exit code.
				await expect(command).resolves.toEqual({ exitCode: 1 });
			} else {
				await expect(command).rejects.toThrow();
			}
			expect(existsSync("child/unexpected.out")).toBe(false);
		});

		it("propagates non-zero project command exits", async () => {
			expect(
				await runProjectCommand('node -e "process.exit(42)"', process.cwd())
			).toEqual({ exitCode: 42 });
		});

		it.skipIf(process.platform === "win32")(
			"reports signal-killed project commands",
			async () => {
				expect(
					await runProjectCommand(
						`node -e "process.kill(process.pid, 'SIGTERM')"`,
						process.cwd()
					)
				).toEqual({ exitCode: 143, signal: "SIGTERM" });
			}
		);

		it.skipIf(process.platform === "win32")(
			"forwards shutdown to a tool started by the command launcher",
			async () => {
				await seed({
					"tool.cjs": nodeScript(`
const fs = require("node:fs");
process.on("SIGTERM", () => {
  fs.writeFileSync("tool-stopped", "true");
  process.exit(0);
});
setInterval(() => {}, 1000);
fs.writeFileSync("tool-ready", "true");
`),
					"launcher.cjs": nodeScript(`
const { spawn } = require("node:child_process");
spawn(process.execPath, ["tool.cjs"], { stdio: "inherit" });
`),
				});
				const before = new Set(process.listeners("SIGTERM"));
				const execution = runProjectCommand("node launcher.cjs", process.cwd());
				const listener = process
					.listeners("SIGTERM")
					.find((fn) => !before.has(fn));
				if (!listener) {
					throw new Error(
						"Project command did not register its shutdown listener"
					);
				}
				try {
					await vi.waitFor(() => {
						expect(readFileSync("tool-ready", "utf8")).toBe("true");
					});
				} finally {
					listener("SIGTERM");
				}

				await expect(execution).resolves.toMatchObject({ signal: "SIGTERM" });
				await vi.waitFor(() => {
					expect(readFileSync("tool-stopped", "utf8")).toBe("true");
				});
			}
		);

		it("reports missing project commands and restores signal listeners", async () => {
			const sigintListeners = process.listenerCount("SIGINT");
			const sigtermListeners = process.listenerCount("SIGTERM");
			const sighupListeners = process.listenerCount("SIGHUP");
			const exitListeners = process.listenerCount("exit");
			const execution = runProjectCommand(
				"cf-missing-project-command",
				process.cwd(),
				{ output: "silent" }
			);
			if (process.platform === "win32") {
				await expect(execution).resolves.toEqual({ exitCode: 1 });
			} else {
				await expect(execution).rejects.toMatchObject({ code: "ENOENT" });
			}
			expect(process.listenerCount("SIGINT")).toBe(sigintListeners);
			expect(process.listenerCount("SIGTERM")).toBe(sigtermListeners);
			expect(process.listenerCount("SIGHUP")).toBe(sighupListeners);
			expect(process.listenerCount("exit")).toBe(exitListeners);
		});

		it("hides environment overrides unless DEBUG is set", async () => {
			const logMessage = vi
				.spyOn(clack.log, "message")
				.mockImplementation(() => {});
			vi.stubEnv("DEBUG", "");

			expect(
				await runProjectCommand('node -e ""', process.cwd(), {
					env: { FOO: "bar" },
				})
			).toEqual({ exitCode: 0 });
			expect(logMessage).toHaveBeenCalledWith('Delegating to node -e ""', {
				output: process.stderr,
				spacing: 0,
			});
		});

		it("lists environment overrides when DEBUG is set", async () => {
			const logMessage = vi
				.spyOn(clack.log, "message")
				.mockImplementation(() => {});
			vi.stubEnv("DEBUG", "1");

			expect(
				await runProjectCommand('node -e ""', process.cwd(), {
					env: { FOO: "bar", BAZ: "qux" },
				})
			).toEqual({ exitCode: 0 });
			expect(logMessage).toHaveBeenCalledWith(
				[
					'Delegating to node -e "" with environment overrides:',
					"  FOO=bar",
					"  BAZ=qux",
				].join("\n"),
				{ output: process.stderr, spacing: 0 }
			);
		});

		it("formats a single environment override", async () => {
			const logMessage = vi
				.spyOn(clack.log, "message")
				.mockImplementation(() => {});
			vi.stubEnv("DEBUG", "1");

			expect(
				await runProjectCommand('node -e ""', process.cwd(), {
					env: { FOO: "bar" },
				})
			).toEqual({ exitCode: 0 });
			expect(logMessage).toHaveBeenCalledWith(
				[
					'Delegating to node -e "" with environment override:',
					"  FOO=bar",
				].join("\n"),
				{ output: process.stderr, spacing: 0 }
			);
		});

		it("preserves a forwarded signal when the command exits cleanly", () => {
			expect(normalizeProjectCommandExit(0, undefined, "SIGINT")).toEqual({
				exitCode: 0,
				signal: "SIGINT",
			});
		});

		it("prefers an observed framework termination signal", () => {
			expect(
				normalizeProjectCommandExit(undefined, "SIGKILL", "SIGINT")
			).toEqual({
				exitCode: 137,
				signal: "SIGKILL",
			});
		});

		it("does not resend Ctrl+C to a Windows framework command", () => {
			expect(shouldRelayProjectCommandSignal("SIGINT", "win32")).toBe(false);
			expect(shouldRelayProjectCommandSignal("SIGTERM", "win32")).toBe(true);
			expect(shouldRelayProjectCommandSignal("SIGINT", "linux")).toBe(true);
		});

		it("forwards arguments to a detected framework command", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"package.json": JSON.stringify({
					name: "astro-project",
					dependencies: { astro: "^5.0.0" },
				}),
				"package-lock.json": "{}",
				"node_modules/astro/package.json": JSON.stringify({
					name: "astro",
					version: "5.0.0",
				}),
				"node_modules/.bin/astro": nodeScript(
					'require("node:fs").writeFileSync("astro-argv.json", JSON.stringify(process.argv.slice(2)));'
				),
			});

			makeExecutable("node_modules/.bin/astro", { npmBin: true });

			const result = await runCf(["dev", "--port", "3000"]);

			expect(result.exitCode).toBe(0);
			expect(JSON.parse(readFileSync("astro-argv.json", "utf8"))).toEqual([
				"dev",
				"--port",
				"3000",
			]);
		});

		it("runs native Vite without a plugin delegate", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "2.0.0",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript("process.exit(0);"),
			});
			makeExecutable("node_modules/vite/bin/vite.js");

			const result = await runCf(["dev"]);
			expect(result.exitCode).toBe(0);
			// The dev server owns the terminal, stdout included.
			expect(vi.mocked(x).mock.lastCall?.[2]?.nodeOptions?.stdio).toEqual([
				"inherit",
				"inherit",
				"inherit",
			]);
		});

		it("runs the Vite+ executable selected by autoconfig", async () => {
			await seed({
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"package.json": JSON.stringify({
					devDependencies: {
						"@cloudflare/vite-plugin": "^2.0.0",
						"vite-plus": "1.5.0",
					},
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					version: "2.0.0",
				}),
				"node_modules/vite-plus/package.json": JSON.stringify({
					name: "vite-plus",
					version: "1.5.0",
					bin: { vp: "bin/vp with ' quote.js" },
				}),
				"node_modules/.bin/vp": nodeScript(
					`require("../vite-plus/bin/vp with ' quote.js");`
				),
				"node_modules/vite-plus/bin/vp with ' quote.js": nodeScript(
					'require("node:fs").writeFileSync("argv.out", JSON.stringify(process.argv.slice(2)));'
				),
			});
			makeExecutable("node_modules/vite-plus/bin/vp with ' quote.js");
			makeExecutable("node_modules/.bin/vp", { npmBin: true });

			const result = await runCf([
				"dev",
				"--mode",
				"staging",
				"--",
				"--port",
				"03000",
			]);

			expect(result.exitCode).toBe(0);
			expect(JSON.parse(readFileSync("argv.out", "utf8"))).toEqual([
				"dev",
				"--mode",
				"staging",
				"--port",
				"03000",
			]);
		});

		it("rejects future Vite plugin major versions", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "next" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "3.0.0-beta.1",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript("process.exit(0);"),
			});
			makeExecutable("node_modules/vite/bin/vite.js");

			await expect(runCf(["dev"])).rejects.toThrow(
				"cf requires @cloudflare/vite-plugin ^2.0.0"
			);
			expect(unframe(std.err)).toMatch(/@cloudflare\/vite-plugin \^2\.0\.0/);
			expect(std.err).toMatch(
				/@cloudflare\/vite-plugin@3\.0\.0-beta\.1 is installed/
			);
		});

		it("propagates a non-zero impl exit code", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "2.0.0",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript("process.exit(17);"),
			});
			makeExecutable("node_modules/vite/bin/vite.js");

			const result = await runCf(["dev"]);
			expect(result.exitCode).toBe(17);
		});

		it.each([{ separator: [] }, { separator: ["--"] }])(
			"forwards unknown flags to the impl with separator $separator",
			async ({ separator }) => {
				// The delegate inherits stdout, so write argv to a file for inspection.
				await seed({
					"package.json": JSON.stringify({
						devDependencies: { "@cloudflare/vite-plugin": "^2.0.0" },
					}),
					"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
						name: "@cloudflare/vite-plugin",
						version: "2.0.0",
					}),
					"cloudflare.config.ts": "export default {};",
					"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
					"node_modules/vite/package.json": JSON.stringify({
						name: "vite",
						version: "8.1.0",
						bin: { vite: "bin/vite.js" },
					}),
					"node_modules/vite/bin/vite.js": nodeScript(
						'require("node:fs").writeFileSync("argv.out", process.argv.slice(2).join("\\n") + "\\n");'
					),
				});
				makeExecutable("node_modules/vite/bin/vite.js");

				const result = await runCf([
					"dev",
					"--mode",
					"staging",
					...separator,
					"--port",
					"03000",
					"--my-vite-flag",
					"9007199254740993",
					"--source:file",
					"nonexistent.txt",
				]);
				expect(result.exitCode).toBe(0);

				const argv = readFileSync(resolve(process.cwd(), "argv.out"), "utf-8")
					.trim()
					.split("\n");
				// First arg is always `dev` (the subcommand cf inserts);
				// the rest are forwarded verbatim. Note unknown flags pass
				// through because of `unknown-options-as-args` in the dev
				// command's parserConfiguration.
				expect(argv).toEqual([
					"dev",
					"--mode",
					"staging",
					"--port",
					"03000",
					"--my-vite-flag",
					"9007199254740993",
					"--source:file",
					"nonexistent.txt",
				]);
			}
		);
	});

	describe("--usage", () => {
		afterEach(() => vi.unstubAllEnvs());

		const seedReportingImpl = async () => {
			// A dev server that reports one batch of DO SQLite writes through the
			// usage protocol and records the arguments cf forwarded to it.
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "^2.0.0-rc.0" },
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "2.0.0-rc.0",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from "@cloudflare/vite-plugin"; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript(
					[
						'const { appendFileSync, writeFileSync } = require("node:fs");',
						'const { join } = require("node:path");',
						'writeFileSync("argv.out", process.argv.slice(2).join("\\n") + "\\n");',
						"const dir = process.env.CLOUDFLARE_USAGE_PATH;",
						"if (dir) {",
						'	const event = { v: 1, worker: "chat", meter: "durable_objects.sql_rows_written", quantity: 250000 };',
						'	appendFileSync(join(dir, `${process.pid}.ndjson`), JSON.stringify(event) + "\\n");',
						"}",
					].join("\n")
				),
			});
			makeExecutable("node_modules/vite/bin/vite.js");
		};

		it("prints the usage the dev server reported", async () => {
			vi.stubEnv("CLOUDFLARE_USAGE_PATH", resolve(process.cwd(), "usage"));
			await seedReportingImpl();

			const result = await runCf(["dev", "--usage", "--port", "3000"]);

			expect(result.exitCode).toBe(0);
			expect(
				readFileSync(resolve(process.cwd(), "argv.out"), "utf8")
					.trim()
					.split("\n")
			).toEqual(["dev", "--port", "3000"]);
			expect(std.err).toMatch(
				/chat\s+Durable Objects\s+SQLite rows written\s+250,000\s+~15M/
			);
		});

		it("writes the usage report when the dev server stops", async () => {
			vi.stubEnv("CLOUDFLARE_USAGE_PATH", resolve(process.cwd(), "usage"));
			await seedReportingImpl();

			const result = await runCf(["dev", "--usage-report", "usage.json"]);

			expect(result.exitCode).toBe(0);
			expect(
				JSON.parse(readFileSync(resolve(process.cwd(), "usage.json"), "utf8"))
			).toMatchObject({
				version: 1,
				workers: [
					{
						worker: "chat",
						operations: [
							{
								meter: "durable_objects.sql_rows_written",
								unit: "rows",
								quantity: 250_000,
							},
						],
					},
				],
			});
		});

		it("does not ask the dev server for usage without the flag", async () => {
			vi.stubEnv("CLOUDFLARE_USAGE_PATH", "");
			await seedReportingImpl();

			const result = await runCf(["dev"]);

			expect(result.exitCode).toBe(0);
			expect(std.err).not.toMatch(/cf dev · usage/);
		});
	});
});

/** Join the lines an error frame wrapped, so a long path can't split a phrase. */
function unframe(text: string): string {
	return text.replaceAll("\n│ ", " ");
}
