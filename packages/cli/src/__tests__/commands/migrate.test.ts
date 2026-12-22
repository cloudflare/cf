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

const mocks = vi.hoisted(() => ({
	analyzeProject: vi.fn(),
	configureProject: vi.fn(),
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

const details = {
	configured: false,
	framework: { id: "static", name: "Static" },
};

describe("cf migrate", () => {
	runInTempDir();

	const std = mockOutputStreams();

	afterEach(() => vi.resetAllMocks());

	beforeEach(() => {
		mocks.analyzeProject.mockResolvedValue(details);
		mocks.configureProject.mockResolvedValue({
			wranglerMigration: {
				...migrationResult,
				changedFiles: ["cloudflare.config.ts"],
			},
		});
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
		expect(mocks.analyzeProject).toHaveBeenCalledWith(process.cwd(), {
			output: "stderr",
			wranglerConfigPath: path.join(process.cwd(), configFile),
			onDetectionError: expect.any(Function),
		});
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: false,
			output: "stderr",
			skipConfirmations: false,
		});
		expect(std.err).toContain("Updated 1 file(s):");
		expect(std.err).toContain("cloudflare.config.ts");
		expect(std.err).toContain("Migration complete.");
	});

	it("migrates the config passed with --wrangler-config", async () => {
		await seed({ "config/wrangler.toml": "name = 'worker'" });
		mocks.configureProject.mockResolvedValue({
			wranglerMigration: {
				...migrationResult,
				changedFiles: ["cloudflare.config.ts", "package.json"],
			},
		});

		await runCf([
			"migrate",
			"--wrangler-config",
			"config/wrangler.toml",
			"--dry-run",
			"--force",
		]);

		expect(mocks.analyzeProject).toHaveBeenCalledWith(
			path.join(process.cwd(), "config"),
			expect.objectContaining({
				wranglerConfigPath: path.join(process.cwd(), "config/wrangler.toml"),
			})
		);
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: true,
			output: "stderr",
			skipConfirmations: true,
		});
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
			expect(mocks.configureProject).not.toHaveBeenCalled();
		}
	);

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
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("stops when it can't detect the project, since setup does the migration", async () => {
		await seed({ "wrangler.jsonc": "{}" });
		const { AutoConfigDetectionError } = await import("@cloudflare/autoconfig");
		mocks.analyzeProject.mockImplementationOnce(
			async (_projectPath, { onDetectionError }) =>
				onDetectionError(
					new AutoConfigDetectionError(
						"Failed to detect an output directory for the project",
						{
							telemetryMessage: "autoconfig details output directory missing",
							configured: false,
						}
					)
				)
		);

		await expect(runCf(["migrate"])).rejects.toThrow(
			"Failed to detect an output directory for the project"
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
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
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("requires an explicit path when no Wrangler config is found", async () => {
		await expect(runCf(["migrate"])).rejects.toThrow(
			`No Wrangler config found in ${process.cwd()}. Pass its path with cf migrate --wrangler-config <file>.`
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("requires an explicit path when multiple Wrangler configs are found", async () => {
		await seed({
			"wrangler.json": "{}",
			"wrangler.toml": "name = 'worker'",
		});

		await expect(runCf(["migrate"])).rejects.toThrow(
			`Multiple Wrangler configs found in ${process.cwd()}. Choose one with cf migrate --wrangler-config <file>`
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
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
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: false,
			output: "stderr",
		});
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

		expect(mocks.configureProject).toHaveBeenCalledExactlyOnceWith(details, {
			dryRun: true,
			output: "stderr",
		});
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

		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("does not offer migration when a project has no Wrangler config", async () => {
		const confirmMigration = vi.fn();

		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).resolves.toBe(false);

		expect(confirmMigration).not.toHaveBeenCalled();
		expect(mocks.configureProject).not.toHaveBeenCalled();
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
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("prints follow-up work and exits unsuccessfully when required", async () => {
		await seed({ "wrangler.json": "{}" });

		mocks.configureProject.mockResolvedValue({
			wranglerMigration: {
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
			},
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
