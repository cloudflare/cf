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

const details = {
	configured: false,
	framework: { id: "vite", name: "Vite" },
	outputDir: "dist",
};

const migrationResult = {
	changedFiles: ["cloudflare.config.ts"],
	followUps: [],
	requiresInstall: false,
	status: "complete",
};

describe("cf migrate", () => {
	runInTempDir();

	const std = mockOutputStreams();

	afterEach(() => vi.resetAllMocks());

	beforeEach(() => {
		mocks.analyzeProject.mockResolvedValue(details);
		mocks.configureProject.mockResolvedValue({
			wranglerMigration: migrationResult,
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
		});
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: false,
			output: "stderr",
			bundler: undefined,
			requireCleanGitWorktree: true,
			enableTargetCliInstallation: true,
		});
		expect(std.err).toContain("Updated 1 file(s):");
		expect(std.err).toContain("cloudflare.config.ts");
		expect(std.err).toContain("Migration complete.");
	});

	it("passes --bundler to project setup as the fallback", async () => {
		await seed({ "wrangler.json": "{}" });

		await runCf(["migrate", "--bundler", "vite"]);

		expect(mocks.configureProject).toHaveBeenCalledWith(
			details,
			expect.objectContaining({ bundler: "vite" })
		);
		expect(std.err).not.toContain("Ignoring --bundler");
	});

	it("accepts an explicit config path and migration options", async () => {
		await seed({ "config/wrangler.toml": "name = 'worker'" });
		mocks.configureProject.mockResolvedValue({
			wranglerMigration: {
				...migrationResult,
				changedFiles: ["cloudflare.config.ts", "package.json"],
			},
		});

		await runCf([
			"migrate",
			"config/wrangler.toml",
			"--bundler",
			"wrangler",
			"--dry-run",
			"--force",
			"--no-install",
		]);

		expect(mocks.analyzeProject).toHaveBeenCalledWith(
			path.join(process.cwd(), "config"),
			{
				output: "stderr",
				wranglerConfigPath: path.join(process.cwd(), "config/wrangler.toml"),
			}
		);
		expect(mocks.configureProject).toHaveBeenCalledWith(details, {
			dryRun: true,
			output: "stderr",
			bundler: "wrangler",
			requireCleanGitWorktree: false,
			enableTargetCliInstallation: false,
		});
		expect(std.out).toBe("");
		expect(std.err).toContain(
			"Would update 2 file(s):\n├─ config/cloudflare.config.ts\n└─ config/package.json"
		);
		expect(std.err).toContain("Migration preview complete.");
	});

	it("warns when project setup requires a different bundler than --bundler", async () => {
		await seed({ "wrangler.json": "{}" });
		mocks.analyzeProject.mockResolvedValue({
			...details,
			framework: { id: "astro", name: "Astro" },
		});
		mocks.configureProject.mockResolvedValue({
			buildTool: "vite",
			wranglerMigration: migrationResult,
		});

		await runCf(["migrate", "--bundler", "wrangler"]);

		expect(std.err).toContain(
			"Ignoring --bundler wrangler: Astro projects require the Vite bundler."
		);
	});

	it("stops when the project is already set up for cf", async () => {
		await seed({ "wrangler.json": "{}" });
		mocks.analyzeProject.mockResolvedValue({ ...details, configured: true });

		await expect(runCf(["migrate"])).rejects.toThrow("Cannot migrate because");
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("stops when the project can't be detected", async () => {
		await seed({ "wrangler.json": "{}" });
		mocks.analyzeProject.mockResolvedValue(undefined);

		await expect(runCf(["migrate"])).rejects.toThrow(
			"cf could not detect the project that wrangler.json belongs to."
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("requires an explicit path when no Wrangler config is found", async () => {
		await expect(runCf(["migrate"])).rejects.toThrow(
			`No Wrangler config found in ${process.cwd()}. Pass its path to cf migrate.`
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("requires an explicit path when multiple Wrangler configs are found", async () => {
		await seed({
			"wrangler.json": "{}",
			"wrangler.toml": "name = 'worker'",
		});

		await expect(runCf(["migrate"])).rejects.toThrow(
			`Multiple Wrangler configs found in ${process.cwd()}. Pass the exact path to cf migrate`
		);
		expect(mocks.configureProject).not.toHaveBeenCalled();
	});

	it("offers to convert a Wrangler config before project setup, without the Git check", async () => {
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
		expect(mocks.configureProject).toHaveBeenCalledWith(
			details,
			expect.objectContaining({
				dryRun: false,
				requireCleanGitWorktree: undefined,
			})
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

		expect(mocks.configureProject).toHaveBeenCalledOnce();
		expect(mocks.configureProject).toHaveBeenCalledWith(
			details,
			expect.objectContaining({ dryRun: true })
		);
	});

	it("stops when the project workflow offer is declined", async () => {
		await seed({ "wrangler.toml": "name = 'worker'" });
		const confirmMigration = vi.fn().mockResolvedValue(false);

		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).rejects.toThrow("cf migrate wrangler.toml");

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
			`Multiple Wrangler configs found in ${process.cwd()}. Pass the exact path to cf migrate`
		);
		await expect(
			maybeMigrateWranglerProject(process.cwd(), confirmMigration)
		).rejects.toThrow("Pass the exact path to cf migrate");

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
		expect(std.err).toContain("Migration requires follow-up work.");
	});
});
