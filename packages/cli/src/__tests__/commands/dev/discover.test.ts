import { resolve } from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it } from "vite-plus/test";
import { discoverImpls } from "../../../commands/dev/discover.js";

/**
 * Unit tests for dev-server discovery. These exercise the
 * manifest-detection logic directly without going through the
 * yargs handler — `discoverImpls(cwd)` is pure (modulo filesystem
 * reads) and deterministic.
 *
 * `runInTempDir()` chdirs to a fresh tmp dir per test and restores
 * after; `seed({...})` writes a tree of files relative to cwd. Both
 * come from `@cloudflare/workers-utils/test-helpers` so cf's tests
 * use the same idioms as `wrangler-tests`.
 *
 * What we cover:
 *   - npm: declared + installed → DiscoveredImpl with binary set
 *   - npm: declared but not installed → binary === null
 *   - npm: not declared → no result
 *   - npm: installed in a listed ancestor node_modules (workspace root)
 *   - npm: declared by the enclosing package of a directory with no manifest
 *   - No manifest: returns empty array
 */
describe("discoverImpls", () => {
	runInTempDir();

	describe("npm", () => {
		it("returns the declared Wrangler delegate when installed", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.136.0" },
				}),
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.136.0",
				}),
				"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
			});
			const results = discoverImpls(process.cwd());
			expect(results).toHaveLength(1);
			expect(results[0]).toMatchObject({
				installed: true,
				installedVersion: "4.136.0",
				binary: resolve("node_modules/wrangler/bin/cf-wrangler.js"),
			});
		});

		it("reports a missing local installation", async () => {
			await seed({
				"package.json": JSON.stringify({
					dependencies: { wrangler: "^4.136.0" },
				}),
			});
			expect(discoverImpls(process.cwd())[0]).toMatchObject({
				installed: false,
				binary: null,
			});
		});

		it("reports a missing delegate in an installed package", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.136.0" },
				}),
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.136.0",
				}),
			});
			expect(discoverImpls(process.cwd())[0]).toMatchObject({
				installed: true,
				binary: null,
			});
		});

		it("ignores a parent project's installation", async () => {
			await seed({
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.136.0",
				}),
				"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
				"child/package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.136.0" },
				}),
			});
			expect(discoverImpls(resolve("child"))[0]).toMatchObject({
				installed: false,
				binary: null,
			});
		});

		it("finds an installation hoisted to a listed workspace root", async () => {
			await seed({
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.163.0",
				}),
				"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
				"apps/worker/package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.163.0" },
				}),
			});
			const results = discoverImpls(resolve("apps/worker"), [
				resolve("apps/worker/node_modules"),
				resolve("apps/node_modules"),
				resolve("node_modules"),
			]);
			expect(results).toHaveLength(1);
			expect(results[0]).toMatchObject({
				installed: true,
				installedVersion: "4.163.0",
				binary: resolve("node_modules/wrangler/bin/cf-wrangler.js"),
				manifestPath: resolve("apps/worker/package.json"),
			});
		});

		it("prefers the nearest listed installation", async () => {
			await seed({
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.163.0",
				}),
				"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
				"apps/worker/package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.170.0" },
				}),
				"apps/worker/node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.170.0",
				}),
				"apps/worker/node_modules/wrangler/bin/cf-wrangler.js":
					"#!/usr/bin/env node\n",
			});
			expect(
				discoverImpls(resolve("apps/worker"), [
					resolve("apps/worker/node_modules"),
					resolve("node_modules"),
				])[0]
			).toMatchObject({
				installedVersion: "4.170.0",
				binary: resolve("apps/worker/node_modules/wrangler/bin/cf-wrangler.js"),
			});
		});

		it("reads the enclosing package when the directory has no manifest", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.163.0" },
				}),
				"node_modules/wrangler/package.json": JSON.stringify({
					name: "wrangler",
					version: "4.163.0",
				}),
				"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
				"workers/api/wrangler.jsonc": "{}",
			});
			expect(discoverImpls(resolve("workers/api"))).toEqual([
				expect.objectContaining({
					installed: true,
					binary: resolve("node_modules/wrangler/bin/cf-wrangler.js"),
					manifestPath: resolve("package.json"),
				}),
			]);
		});

		it("does not read past the nearest package", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.163.0" },
				}),
				"child/package.json": JSON.stringify({ name: "child" }),
				"child/src/index.ts": "",
			});
			expect(discoverImpls(resolve("child/src"))).toEqual([]);
		});

		it.each(["directory", "file"])(
			"does not read past a repository root (.git %s)",
			async (kind) => {
				await seed({
					"package.json": JSON.stringify({
						devDependencies: { wrangler: "^4.163.0" },
					}),
					[kind === "directory" ? "repo/.git/HEAD" : "repo/.git"]: "",
					"repo/worker/index.ts": "",
				});
				expect(discoverImpls(resolve("repo/worker"))).toEqual([]);
			}
		);

		it("reads a package at the repository root", async () => {
			await seed({
				".git/HEAD": "",
				"package.json": JSON.stringify({
					devDependencies: { wrangler: "^4.163.0" },
				}),
				"worker/index.ts": "",
			});
			expect(discoverImpls(resolve("worker"))[0]).toMatchObject({
				manifestPath: resolve("package.json"),
			});
		});

		it("leaves Vite command selection to autoconfig", async () => {
			await seed({
				"package.json": JSON.stringify({
					devDependencies: { "@cloudflare/vite-plugin": "beta" },
				}),
			});
			expect(discoverImpls(process.cwd())).toEqual([]);
		});

		it("handles malformed package.json", async () => {
			await seed({ "package.json": "{ this is not valid JSON" });
			expect(discoverImpls(process.cwd())).toEqual([]);
		});
	});

	describe("no manifest", () => {
		it("returns an empty array when cwd has no recognised manifest", () => {
			expect(discoverImpls(process.cwd())).toEqual([]);
		});
	});
});
