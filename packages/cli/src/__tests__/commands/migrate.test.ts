import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import {
	findWranglerConfig,
	maybeMigrateWranglerProject,
} from "../../lib/wrangler-migration.js";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";
import type * as AutoConfigAdapter from "../../lib/autoconfig.js";
import type * as AutoConfig from "@cloudflare/autoconfig";

const mocks = vi.hoisted(() => ({
	analyzeProject: vi.fn(),
	configureProject: vi.fn(),
	migrateBundler: vi.fn(),
	migrateWranglerConfig: vi.fn(),
}));

vi.mock("@cloudflare/autoconfig", async (importOriginal) => ({
	...(await importOriginal<typeof AutoConfig>()),
	migrateBundler: mocks.migrateBundler,
	migrateWranglerConfig: mocks.migrateWranglerConfig,
}));

vi.mock("../../lib/autoconfig.js", async (importOriginal) => ({
	...(await importOriginal<typeof AutoConfigAdapter>()),
	analyzeProject: mocks.analyzeProject,
	configureProject: mocks.configureProject,
}));

const migrationResult = {
	changedFiles: [],
	followUps: [],
	requiresInstall: false,
	status: "complete",
};

describe("cf migrate", () => {
	runInTempDir();

	const std = mockOutputStreams();

	afterEach(() => vi.resetAllMocks());

	beforeEach(() => {
		mocks.analyzeProject.mockResolvedValue(undefined);
		mocks.migrateWranglerConfig.mockResolvedValue({
			...migrationResult,
			changedFiles: ["cloudflare.config.ts"],
		});
		mocks.migrateBundler.mockResolvedValue(migrationResult);
	});

	it.each([
		["wrangler.json", "{}"],
		["wrangler.jsonc", "{}"],
		["wrangler.toml", "name = 'worker'"],
	])("discovers %s and runs the migration", async (configFile, contents) => {
		await seed({ [configFile]: contents });

		const result = await runCf(["migrate"]);

		expect(result.exitCode).toBe(0);
		expect(std.out).toBe("");
		expect(mocks.migrateWranglerConfig).toHaveBeenCalledWith(
			path.join(process.cwd(), configFile),
			{ dryRun: false, force: false }
		);
		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), configFile),
			{ bundler: "wrangler", dryRun: false }
		);
		expect(std.err).toContain(
			"Using the Wrangler bundler because @cloudflare/vite-plugin is not declared."
		);
		expect(std.err).toContain("Updated 1 file(s):");
		expect(std.err).toContain("cloudflare.config.ts");
		expect(std.err).toContain("Migration complete.");
	});

	it.each([
		"dependencies",
		"devDependencies",
		"peerDependencies",
		"optionalDependencies",
	])(
		"selects Vite when @cloudflare/vite-plugin is declared in %s",
		async (dependencyField) => {
			await seed({
				"package.json": JSON.stringify({
					[dependencyField]: { "@cloudflare/vite-plugin": "^1.60.2" },
				}),
				"wrangler.jsonc": "{}",
			});

			await runCf(["migrate"]);

			expect(mocks.migrateBundler).toHaveBeenCalledWith(
				path.join(process.cwd(), "wrangler.jsonc"),
				expect.objectContaining({ bundler: "vite" })
			);
			expect(std.err).toContain(
				"Using the Vite bundler because @cloudflare/vite-plugin is declared."
			);
		}
	);

	it("detects the bundler from the Wrangler config directory", async () => {
		await seed({
			"config/package.json": JSON.stringify({
				devDependencies: { "@cloudflare/vite-plugin": "^1.60.2" },
			}),
			"config/wrangler.toml": "name = 'worker'",
		});

		await runCf(["migrate", "--wrangler-config", "config/wrangler.toml"]);

		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), "config/wrangler.toml"),
			expect.objectContaining({ bundler: "vite" })
		);
		expect(std.err).toContain(
			"Using the Vite bundler because @cloudflare/vite-plugin is declared."
		);
	});

	it("migrates the config passed with --wrangler-config", async () => {
		await seed({ "config/wrangler.toml": "name = 'worker'" });
		mocks.migrateBundler.mockResolvedValue({
			...migrationResult,
			changedFiles: ["package.json"],
		});

		await runCf([
			"migrate",
			"--wrangler-config",
			"config/wrangler.toml",
			"--dry-run",
			"--force",
		]);

		expect(mocks.migrateWranglerConfig).toHaveBeenCalledWith(
			path.join(process.cwd(), "config/wrangler.toml"),
			{ dryRun: true, force: true }
		);
		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), "config/wrangler.toml"),
			{ bundler: "wrangler", dryRun: true }
		);
		expect(std.out).toBe("");
		expect(std.err).toContain(
			"Would update 2 file(s):\n├─ config/cloudflare.config.ts\n└─ config/package.json"
		);
		expect(std.err).toContain("Migration preview complete.");
	});

	it.each([
		[
			"wrangler.toml",
			'name = "worker"\ncompatibility_date = @',
			"2:22: Invalid TOML document: invalid value",
		],
		["wrangler.json", '{\n  "name": ', "2:11: ValueExpected"],
		["wrangler.jsonc", '{\n  "name": ', "2:11: ValueExpected"],
	])(
		"reports the location of malformed %s",
		async (fileName, contents, error) => {
			const file = path.join("config", fileName);
			await seed({ [file]: contents });
			const actual = await vi.importActual<typeof AutoConfigAdapter>(
				"../../lib/autoconfig.js"
			);
			mocks.analyzeProject.mockImplementationOnce(actual.analyzeProject);

			await expect(
				runCf(["migrate", "--wrangler-config", file, "--dry-run"])
			).rejects.toThrow(`${file}:${error}`);

			const record = vi.mocked(process.stderr.write).mock.lastCall?.[0];
			expect(JSON.parse(String(record))).toEqual({
				error: { kind: "command", message: `${file}:${error}` },
			});
			expect(std.out).toBe("");
			expect(await readFile(file, "utf8")).toBe(contents);
			await expect(
				stat(path.join("config", "cloudflare.config.ts"))
			).rejects.toHaveProperty("code", "ENOENT");
			expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
			expect(mocks.configureProject).not.toHaveBeenCalled();
			expect(mocks.migrateBundler).not.toHaveBeenCalled();
		}
	);

	it("detects the project first and uses the bundler that project setup requires", async () => {
		await seed({ "wrangler.json": "{}" });
		const details = {
			configured: false,
			framework: { id: "astro", name: "Astro" },
			outputDir: "dist",
		};
		mocks.analyzeProject.mockResolvedValue(details);
		// Setup reports the output directory, including one changed at its prompt
		mocks.configureProject.mockResolvedValue({
			buildTool: "vite",
			outputDir: "build",
		});

		await runCf(["migrate"]);

		const configPath = path.join(process.cwd(), "wrangler.json");
		expect(mocks.analyzeProject).toHaveBeenCalledWith(process.cwd(), {
			output: "stderr",
			wranglerConfigPath: configPath,
		});
		expect(mocks.analyzeProject.mock.invocationCallOrder[0]).toBeLessThan(
			mocks.migrateWranglerConfig.mock.invocationCallOrder[0] ?? 0
		);
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: false,
			output: "stderr",
		});
		// Vite deploys the build output, so the migration doesn't ask about an assets directory there
		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			configPath,
			expect.objectContaining({ bundler: "vite", outputDir: "build" })
		);
		expect(std.err).not.toContain("Using the");
	});

	it("rejects OpenNext from an explicit Wrangler config before migrating", async () => {
		const { analyzeProject } = await vi.importActual<typeof AutoConfigAdapter>(
			"../../lib/autoconfig.js"
		);
		mocks.analyzeProject.mockImplementationOnce(analyzeProject);
		await seed({
			"app/package.json": JSON.stringify({
				name: "opennext-project",
				dependencies: { next: "16.4.5", "@opennextjs/cloudflare": "^1.0.0" },
				scripts: { build: "next build" },
			}),
			"app/package-lock.json": "{}",
			"app/custom.wrangler.jsonc":
				'{"name":"opennext-project","main":".open-next/worker.js"}',
		});

		await expect(
			runCf(["migrate", "--wrangler-config", "app/custom.wrangler.jsonc"])
		).rejects.toThrow(/OpenNext builds are not supported by cf/);
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
		expect(mocks.migrateBundler).not.toHaveBeenCalled();
		expect(std.err).not.toContain("Using the");
	});

	it("accepts --wrangler-config only once", async () => {
		await expect(
			runCf([
				"migrate",
				"--wrangler-config",
				"a.toml",
				"--wrangler-config",
				"b.toml",
			])
		).rejects.toThrow("--wrangler-config can only be specified once.");
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("requires an explicit path when no Wrangler config is found", async () => {
		await expect(runCf(["migrate"])).rejects.toThrow(
			`No Wrangler config found in ${process.cwd()}. Pass its path with cf migrate --wrangler-config <file>.`
		);
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("requires an explicit path when multiple Wrangler configs are found", async () => {
		await seed({
			"wrangler.json": "{}",
			"wrangler.toml": "name = 'worker'",
		});

		await expect(runCf(["migrate"])).rejects.toThrow(
			`Multiple Wrangler configs found in ${process.cwd()}. Choose one with cf migrate --wrangler-config <file>`
		);
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("offers to convert a Wrangler config before project setup", async () => {
		await seed({ "wrangler.jsonc": "{}" });
		const confirmMigration = vi.fn().mockResolvedValue(true);

		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).resolves.toBe(true);

		expect(confirmMigration).toHaveBeenCalledWith(
			expect.stringContaining("wrangler.jsonc"),
			{
				defaultValue: true,
				fallbackValue: false,
			}
		);
		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), "wrangler.jsonc"),
			{ bundler: "wrangler", dryRun: false }
		);
	});

	it("dry-runs an accepted Wrangler config conversion before project setup", async () => {
		await seed({ "wrangler.jsonc": "{}" });
		const confirmMigration = vi.fn().mockResolvedValue(true);

		await expect(
			maybeMigrateWranglerProject(
				process.cwd(),
				confirmMigration,
				"stderr",
				true
			)
		).resolves.toBe(true);

		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), "wrangler.jsonc"),
			{ bundler: "wrangler", dryRun: true }
		);
		expect(mocks.migrateBundler).toHaveBeenCalledOnce();
	});

	it("uses Vite for automatic migration when the plugin is declared", async () => {
		await seed({
			"config/package.json": JSON.stringify({
				devDependencies: { "@cloudflare/vite-plugin": "^1.60.2" },
			}),
			"config/wrangler.jsonc": "{}",
		});
		const confirmMigration = vi.fn().mockResolvedValue(true);

		await expect(
			maybeMigrateWranglerProject(
				path.join(process.cwd(), "config"),
				confirmMigration
			)
		).resolves.toBe(true);

		expect(mocks.migrateBundler).toHaveBeenCalledWith(
			path.join(process.cwd(), "config", "wrangler.jsonc"),
			expect.objectContaining({ bundler: "vite" })
		);
	});

	it("names the migrated files from the caller's directory", async () => {
		await seed({ "app/wrangler.jsonc": "{}" });
		const cwd = process.cwd();
		const projectPath = path.join(cwd, "app");
		// prepareProject runs setup from inside the project, as cf init does for another directory
		process.chdir(projectPath);
		try {
			await maybeMigrateWranglerProject(
				projectPath,
				vi.fn().mockResolvedValue(true),
				"stderr",
				false,
				cwd
			);
		} finally {
			process.chdir(cwd);
		}

		// The captured output uses forward slashes on every platform
		expect(std.err).toContain(
			"Updated 1 file(s):\n└─ app/cloudflare.config.ts"
		);
	});

	it("stops when the project workflow offer is declined", async () => {
		await seed({ "wrangler.toml": "name = 'worker'" });
		const confirmMigration = vi.fn().mockResolvedValue(false);

		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).rejects.toThrow(
			"or run cf migrate first. If migrating the config doesn't work, please open an issue at https://github.com/cloudflare/cf."
		);

		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("does not offer migration when a project has no Wrangler config", async () => {
		const confirmMigration = vi.fn();

		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).resolves.toBe(false);

		expect(confirmMigration).not.toHaveBeenCalled();
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("does not offer automatic migration when multiple configs are found", async () => {
		await seed({
			"wrangler.json": "{}",
			"wrangler.toml": "name = 'worker'",
		});
		const confirmMigration = vi.fn();

		await expect(findWranglerConfig(process.cwd())).rejects.toThrow(
			`Multiple Wrangler configs found in ${process.cwd()}. Choose one with cf migrate --wrangler-config <file>`
		);
		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).rejects.toThrow("cf migrate --wrangler-config <file>");

		expect(confirmMigration).not.toHaveBeenCalled();
		expect(mocks.migrateWranglerConfig).not.toHaveBeenCalled();
	});

	it("prints follow-up work and exits unsuccessfully when required", async () => {
		await seed({ "wrangler.json": "{}" });

		mocks.migrateBundler.mockResolvedValue({
			...migrationResult,
			followUps: [
				{
					blocking: true,
					code: "manual-migration",
					docsUrl: "https://developers.cloudflare.com/workers/",
					message: "Migrate this setting manually.",
					sourcePath: "durable_objects.migrations",
				},
			],
			status: "needs-intervention",
		});

		const result = await runCf(["migrate"]);

		expect(result.exitCode).toBe(1);
		expect(std.out).toBe("");
		expect(std.err).toContain(
			"Follow-up work:\n└─ [required] durable_objects.migrations: Migrate this setting manually.\n   └─ https://developers.cloudflare.com/workers/"
		);
		const record = vi.mocked(process.stderr.write).mock.lastCall?.[0];
		expect(JSON.parse(String(record))).toEqual({
			error: {
				kind: "command",
				message:
					"Migration requires follow-up work.\ndurable_objects.migrations: Migrate this setting manually.",
			},
		});
	});
});
