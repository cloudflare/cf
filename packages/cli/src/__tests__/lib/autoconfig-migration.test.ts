import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { prepareProject } from "../../lib/autoconfig.js";
import type { AutoConfigDetails } from "@cloudflare/autoconfig";

const mocks = vi.hoisted(() => ({
	getDetailsForAutoConfig: vi.fn(),
	findWranglerConfig: vi.fn(),
	setUpProject: vi.fn(),
}));

vi.mock("@cloudflare/autoconfig", () => ({
	AutoConfigDetectionError: class AutoConfigDetectionError extends Error {},
	getDetailsForAutoConfig: mocks.getDetailsForAutoConfig,
}));

vi.mock("../../lib/wrangler-migration.js", () => ({
	findWranglerConfig: mocks.findWranglerConfig,
	setUpProject: mocks.setUpProject,
}));

const unconfiguredDetails = {
	configured: false,
	projectPath: "/project",
	workerName: "worker",
	framework: {},
	outputDir: "dist",
	packageManager: {},
} as AutoConfigDetails;

const configuredDetails = { ...unconfiguredDetails, configured: true };

async function detectionError(): Promise<Error> {
	const { AutoConfigDetectionError } = await import("@cloudflare/autoconfig");
	return new AutoConfigDetectionError("not detected", {
		telemetryMessage: "not detected",
		configured: false,
	});
}

describe("project preparation", () => {
	afterEach(() => vi.resetAllMocks());

	it("does not set up a project already configured for cf", async () => {
		mocks.getDetailsForAutoConfig.mockResolvedValue(configuredDetails);

		await expect(prepareProject("/project")).resolves.toEqual({
			details: configuredDetails,
		});
		expect(mocks.setUpProject).not.toHaveBeenCalled();
	});

	it("does not set up a configured project during a dry run", async () => {
		mocks.getDetailsForAutoConfig.mockResolvedValue(configuredDetails);

		await expect(prepareProject("/project", { dryRun: true })).resolves.toEqual(
			{ details: configuredDetails }
		);
		expect(mocks.setUpProject).not.toHaveBeenCalled();
	});

	it("sets up the project the same way as cf migrate, then reanalyzes it", async () => {
		const details: AutoConfigDetails = {
			...unconfiguredDetails,
			commandError: {
				code: "vite-plugin-not-installed",
				message: "@cloudflare/vite-plugin is not installed",
			},
		};
		const configuration = {
			scripts: {},
			outputDir: "dist",
			buildCommand: "npm run build",
		};
		mocks.getDetailsForAutoConfig
			.mockResolvedValueOnce(details)
			.mockResolvedValueOnce(configuredDetails);
		mocks.findWranglerConfig.mockResolvedValue("/project/wrangler.jsonc");
		mocks.setUpProject.mockResolvedValue(configuration);

		await expect(prepareProject("/project")).resolves.toEqual({
			details: configuredDetails,
			configuration,
		});
		expect(mocks.setUpProject).toHaveBeenCalledWith(details, {
			dryRun: undefined,
			output: "stderr",
		});
		expect(mocks.getDetailsForAutoConfig).toHaveBeenCalledTimes(2);
	});

	it("keeps the pre-setup details when the configured project cannot be analyzed", async () => {
		const configuration = { scripts: {}, outputDir: "dist" };
		mocks.getDetailsForAutoConfig
			.mockResolvedValueOnce(unconfiguredDetails)
			.mockRejectedValueOnce(await detectionError());
		mocks.setUpProject.mockResolvedValue(configuration);

		await expect(prepareProject("/project")).resolves.toEqual({
			details: unconfiguredDetails,
			configuration,
		});
	});

	it("previews setup during a dry run", async () => {
		const configuration = { buildCommand: "npm run build" };
		mocks.getDetailsForAutoConfig.mockResolvedValue(unconfiguredDetails);
		mocks.setUpProject.mockResolvedValue(configuration);

		await expect(prepareProject("/project", { dryRun: true })).resolves.toEqual(
			{ details: unconfiguredDetails, configuration, setupNeeded: true }
		);
		expect(mocks.setUpProject).toHaveBeenCalledWith(unconfiguredDetails, {
			dryRun: true,
			output: "stderr",
		});
		expect(mocks.getDetailsForAutoConfig).toHaveBeenCalledOnce();
	});

	it("stops before setup when several Wrangler configs are found", async () => {
		mocks.getDetailsForAutoConfig.mockResolvedValue(unconfiguredDetails);
		mocks.findWranglerConfig.mockRejectedValue(
			new Error("Multiple Wrangler configs found in /project.")
		);

		await expect(prepareProject("/project")).rejects.toThrow(
			"Multiple Wrangler configs found"
		);
		expect(mocks.setUpProject).not.toHaveBeenCalled();
	});

	it("stops when a Wrangler project can't be detected", async () => {
		mocks.getDetailsForAutoConfig.mockRejectedValue(await detectionError());
		mocks.findWranglerConfig.mockResolvedValue("/project/wrangler.jsonc");

		await expect(prepareProject("/project")).rejects.toThrow(
			"cf could not detect the project that wrangler.jsonc belongs to."
		);
		expect(mocks.setUpProject).not.toHaveBeenCalled();
	});

	it("leaves a project it can't detect, without a Wrangler config, to the build", async () => {
		mocks.getDetailsForAutoConfig.mockRejectedValue(await detectionError());
		mocks.findWranglerConfig.mockResolvedValue(undefined);

		await expect(prepareProject("/project")).resolves.toEqual({
			details: undefined,
		});
		expect(mocks.setUpProject).not.toHaveBeenCalled();
	});
});
