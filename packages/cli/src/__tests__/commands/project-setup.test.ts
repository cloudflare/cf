import { existsSync, readFileSync, realpathSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { resolve } from "node:path";
import {
	installPackages,
	installWrangler,
} from "@cloudflare/cli-shared-helpers/packages";
import { loadAndParseConfig } from "@cloudflare/config";
import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import {
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { runBuild } from "../../commands/build/index.js";
import { runCf } from "../helpers/run-cf.js";

vi.mock("@cloudflare/cli-shared-helpers/packages", () => ({
	installPackages: vi.fn(),
	installWrangler: vi.fn(),
}));

describe("existing project setup", () => {
	runInTempDir();
	mockConsoleMethods();

	beforeAll(() => {
		const autoconfigHelpers = findPackageJSON(
			"@cloudflare/cli-shared-helpers",
			import.meta.resolve("@cloudflare/autoconfig")
		);
		const mockedHelpers = findPackageJSON(
			"@cloudflare/cli-shared-helpers",
			import.meta.url
		);
		if (
			!autoconfigHelpers ||
			!mockedHelpers ||
			realpathSync(autoconfigHelpers) !== realpathSync(mockedHelpers)
		) {
			throw new Error(
				"The project setup tests must mock the same cli-shared-helpers installation that autoconfig uses."
			);
		}
	});

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("scaffolds a static project without a manifest or TypeScript config", async () => {
		await seed({
			"site/index.html": "<h1>Hello</h1>",
			// Setup installs cf, which the generated config imports; the install is mocked here
			"site/node_modules/cf/package.json": JSON.stringify({
				name: "cf",
				type: "module",
				exports: { "./config": "./config.mjs" },
			}),
			"site/node_modules/cf/config.mjs": `export * from ${JSON.stringify(import.meta.resolve("@cloudflare/config/public"))};`,
		});

		process.chdir("site");
		expect(await runCf(["migrate"], { CI: "true" })).toEqual({
			exitCode: 0,
		});
		process.chdir("..");

		const { result } = await loadAndParseConfig(
			resolve("site/cloudflare.config.ts"),
			{
				isPreview: false,
				mode: undefined,
			}
		);
		expect(result).toMatchObject({
			success: true,
			data: { worker: { name: "site" } },
		});
		expect(JSON.parse(readFileSync("site/package.json", "utf8"))).toMatchObject(
			{
				type: "module",
				scripts: { dev: "cf dev", build: "cf build" },
			}
		);
		expect(
			JSON.parse(readFileSync("site/tsconfig.json", "utf8"))
		).toMatchObject({
			compilerOptions: { moduleResolution: "bundler" },
		});
		expect(installPackages).toHaveBeenCalledWith(
			expect.any(String),
			expect.arrayContaining(["cf@latest", "typescript"]),
			expect.objectContaining({ cwd: resolve("site"), dev: true })
		);
		expect(installWrangler).not.toHaveBeenCalled();
		expect(readFileSync("site/.assetsignore", "utf8").split(/\r?\n/)).toEqual(
			expect.arrayContaining([
				"/package.json",
				"/tsconfig.json",
				"node_modules",
				"/.cloudflare",
			])
		);
	});

	it("preserves existing scripts and TypeScript settings", async () => {
		const tsconfig =
			'{\n  // Keep the project settings\n  "compilerOptions": { "target": "es2022", "strict": false }\n}\n';
		await seed({
			"site/index.html": "<h1>Hello</h1>",
			"site/package.json": JSON.stringify({
				name: "site",
				type: "module",
				scripts: { build: "node build.mjs", lint: "eslint ." },
			}),
			"site/tsconfig.json": tsconfig,
		});

		process.chdir("site");
		expect(await runCf(["migrate"], { CI: "true" })).toEqual({
			exitCode: 0,
		});
		process.chdir("..");

		expect(JSON.parse(readFileSync("site/package.json", "utf8"))).toMatchObject(
			{
				scripts: { build: "node build.mjs", lint: "eslint .", dev: "cf dev" },
			}
		);
		expect(readFileSync("site/tsconfig.json", "utf8")).toBe(tsconfig);
		expect(existsSync("site/cloudflare.config.ts")).toBe(true);
		expect(installPackages).toHaveBeenCalledWith(
			"npm",
			["cf@latest"],
			expect.objectContaining({ cwd: resolve("site") })
		);
	});

	it("does not write project files or install tooling when previewing implicit build setup", async () => {
		await seed({ "index.html": "<h1>Hello</h1>" });

		await expect(runBuild(undefined, { dryRun: true })).resolves.toBe(
			"setup-needed"
		);

		for (const file of [
			"cloudflare.config.ts",
			"package.json",
			"tsconfig.json",
			".assetsignore",
		]) {
			expect(existsSync(file)).toBe(false);
		}
		expect(installPackages).not.toHaveBeenCalled();
		expect(installWrangler).not.toHaveBeenCalled();
	});
});
