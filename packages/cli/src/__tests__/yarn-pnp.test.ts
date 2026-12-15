import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { afterEach, describe, expect, it } from "vite-plus/test";
import pkg from "../../package.json" with { type: "json" };
import {
	discoverImpls,
	type DiscoveredImpl,
} from "../commands/dev/discover.js";
import { resolveProjectImpl } from "../commands/dev/impl.js";
import { findKnownImpl } from "../commands/dev/known-impls.js";
import { spawnImpl } from "../commands/dev/spawn.js";
import { CliExit } from "../lib/cli-exit.js";

/**
 * Yarn's Plug'n'Play linker serves packages from its zip cache, but Node loads
 * cf's ESM entry points itself and fails with `EBADF` there on some Node
 * versions (22.19.0 and 24.15.0, not 24.22.1). Asking Yarn to unplug cf keeps
 * `yarn cf` working on every supported Node version.
 */
describe("Yarn PnP packaging", () => {
	it("asks Yarn to unplug cf", () => {
		expect(pkg.preferUnplugged).toBe(true);
	});
});

/**
 * Without Yarn's runtime in the cf process, which is how `npx cf` or a global
 * cf runs inside such a project, the PnP cache is unreachable, so cf says how
 * to reach it rather than suggesting an install that already happened.
 */
describe("a Yarn PnP project without Yarn's runtime", () => {
	runInTempDir();

	async function seedPnpProject() {
		await seed({
			"project/.pnp.cjs": "",
			"project/package.json": JSON.stringify({
				devDependencies: { wrangler: "^4.173.1" },
			}),
		});
	}

	it("reports the declared impl as readable only through Yarn", async () => {
		await seedPnpProject();
		expect(discoverImpls(resolve("project"))[0]).toMatchObject({
			installed: false,
			binary: null,
			needsPnpRuntime: true,
		});
	});

	it("ignores a .pnp.cjs outside the workspace", async () => {
		// Discovery keeps the node_modules search inside the project and its
		// workspace roots, so a marker above them is not this project's linker.
		await seed({
			"outer/.pnp.cjs": "",
			"outer/app/package.json": JSON.stringify({
				devDependencies: { wrangler: "^4.173.1" },
			}),
		});
		expect(discoverImpls(resolve("outer/app"))[0]).toMatchObject({
			installed: false,
			binary: null,
			needsPnpRuntime: false,
		});
	});

	it("tells the user to install cf in the project and run it through Yarn", async () => {
		await seedPnpProject();
		let exit: CliExit | undefined;
		try {
			resolveProjectImpl(resolve("project"));
		} catch (error) {
			exit = error as CliExit;
		}
		expect(exit).toBeInstanceOf(CliExit);
		// `yarn cf` resolves only the project's own dependencies, and this advice
		// reaches users whose cf came from npx or a global install.
		expect(exit?.diagnostic).toMatch(/yarn add -D cf/);
		expect(exit?.diagnostic).toMatch(/yarn cf dev/);
	});
});

describe("a Yarn runtime loaded for another project", () => {
	runInTempDir();

	afterEach(() => {
		delete (process.versions as { pnp?: unknown }).pnp;
	});

	it("keeps ignoring a parent project's installation", async () => {
		// Yarn falls back to plain resolution for an issuer outside its project,
		// so a runtime loaded for one project must not widen this one's search.
		(process.versions as { pnp?: unknown }).pnp = "3";
		await seed({
			"node_modules/wrangler/package.json": JSON.stringify({
				name: "wrangler",
				version: "4.173.1",
			}),
			"node_modules/wrangler/bin/cf-wrangler.js": "#!/usr/bin/env node\n",
			"child/package.json": JSON.stringify({
				devDependencies: { wrangler: "^4.173.1" },
			}),
		});
		expect(discoverImpls(resolve("child"))[0]).toMatchObject({
			installed: false,
			binary: null,
		});
	});
});

describe("spawnImpl from a Yarn cache zip", () => {
	it("runs a delegate that cannot be executed itself through Node", async () => {
		const root = mkdtempSync(join(tmpdir(), "cf-pnp-spawn-"));
		const pkgRoot = join(
			root,
			"wrangler-npm-4.173.1-abc-10c0.zip",
			"node_modules",
			"wrangler"
		);
		const binPath = join(pkgRoot, "bin", "cf-wrangler.js");
		const argFile = join(root, "argv");
		try {
			mkdirSync(join(pkgRoot, "bin"), { recursive: true });
			writeFileSync(
				binPath,
				`#!/usr/bin/env node
require("node:fs").writeFileSync(${JSON.stringify(argFile)}, JSON.stringify(process.argv.slice(2)));
`
			);
			// Only Node can read a file inside a cache zip, so the delegate must not
			// be executable in its own right for this to pin the Node invocation.
			chmodSync(binPath, 0o644);

			const impl = findKnownImpl("wrangler");
			if (!impl) {
				throw new Error("Missing known Node implementation");
			}
			const discovered: DiscoveredImpl = {
				impl,
				binary: binPath,
				manifestPath: "(test)",
			};

			expect(
				await spawnImpl(discovered, "build", ["--label", "two words"])
			).toEqual({ exitCode: 0 });
			expect(JSON.parse(readFileSync(argFile, "utf-8"))).toEqual([
				"build",
				"--label",
				"two words",
			]);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
