import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createMockDeployContext } from "../../helpers/mock-deploy-context.js";
import { setupMsw } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";
import {
	ACCOUNT_ID,
	buildDelegateWasCalled,
	buildOutputRootConfig,
	captureDeployment,
	mockDefaultHandlers,
	mockExistingWorker,
	mockWorkerUpload,
	seedBuildDelegate,
	workerConfig,
} from "./helpers.js";

vi.mock("../../../lib/deploy-context.js", () => ({
	createDeployContext: (authToken: string) =>
		createMockDeployContext(authToken),
}));

describe("cf deploy — Durable Object code update strategy", () => {
	setupMsw();
	runInTempDir();
	mockConsoleMethods();

	beforeEach(async () => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", ACCOUNT_ID);
		mockDefaultHandlers();
		await seedBuildDelegate();
		await seed({
			".cloudflare/output/v1/config.json": buildOutputRootConfig(),
			".cloudflare/output/v1/workers/default/worker.config.json":
				workerConfig(),
			".cloudflare/output/v1/workers/default/bundle/index.js":
				"export default { fetch() { return new Response('ok'); } }",
		});
	});

	it("leaves the strategy to the API when no flag is passed", async () => {
		mockExistingWorker();
		const upload = mockWorkerUpload();
		const deployment = captureDeployment();

		const { exitCode } = await runCf(["deploy", "--prebuilt"]);

		expect(exitCode).toBe(0);
		expect(deployment.called).toBe(true);
		expect(deployment.body).not.toHaveProperty("code_update_strategy");
		expect(upload.metadata).not.toHaveProperty("code_update_strategy");
	});

	it.each([
		{
			flags: ["--durable-objects-code-update-mode", "immediate"],
			strategy: { mode: "immediate" },
		},
		{
			flags: ["--durable-objects-code-update-mode", "deferred"],
			strategy: { mode: "deferred" },
		},
		{
			flags: [
				"--durable-objects-code-update-mode=deferred",
				"--durable-objects-code-update-max-delay=30.5",
			],
			strategy: { mode: "deferred", max_delay: 30.5 },
		},
	])(
		"sends $strategy with the deployment of an existing Worker",
		async ({ flags, strategy }) => {
			mockExistingWorker();
			const upload = mockWorkerUpload();
			const deployment = captureDeployment();

			const { exitCode } = await runCf(["deploy", "--prebuilt", ...flags]);

			expect(exitCode).toBe(0);
			expect(deployment.body?.code_update_strategy).toEqual(strategy);
			expect(upload.metadata).not.toHaveProperty("code_update_strategy");
		}
	);

	it("sends the strategy in the upload metadata of a new Worker", async () => {
		const upload = mockWorkerUpload();
		const deployment = captureDeployment();

		const { exitCode } = await runCf([
			"deploy",
			"--prebuilt",
			"--durable-objects-code-update-mode",
			"deferred",
			"--durable-objects-code-update-max-delay",
			"0",
		]);

		expect(exitCode).toBe(0);
		expect(upload.metadata?.code_update_strategy).toEqual({
			mode: "deferred",
			max_delay: 0,
		});
		expect(deployment.called).toBe(false);
	});

	it("leaves the max delay range to the API", async () => {
		mockExistingWorker();
		mockWorkerUpload();
		const deployment = captureDeployment();

		const { exitCode } = await runCf([
			"deploy",
			"--prebuilt",
			"--durable-objects-code-update-mode",
			"deferred",
			"--durable-objects-code-update-max-delay",
			"86401",
		]);

		expect(exitCode).toBe(0);
		expect(deployment.body?.code_update_strategy).toEqual({
			mode: "deferred",
			max_delay: 86401,
		});
	});

	it.each([
		{
			flags: ["--durable-objects-code-update-max-delay", "30"],
			error:
				"--durable-objects-code-update-max-delay requires --durable-objects-code-update-mode deferred",
		},
		{
			flags: [
				"--durable-objects-code-update-mode",
				"immediate",
				"--durable-objects-code-update-max-delay",
				"30",
			],
			error:
				"--durable-objects-code-update-max-delay requires --durable-objects-code-update-mode deferred",
		},
		...["soon", "30s"].map((maxDelay) => ({
			flags: [
				"--durable-objects-code-update-mode",
				"deferred",
				"--durable-objects-code-update-max-delay",
				maxDelay,
			],
			error: "--durable-objects-code-update-max-delay expects a finite number.",
		})),
		{
			flags: [
				"--durable-objects-code-update-mode",
				"deferred",
				"--durable-objects-code-update-max-delay",
				"30",
				"--durable-objects-code-update-max-delay",
				"60",
			],
			error: "--durable-objects-code-update-max-delay must be provided once.",
		},
		{
			flags: ["--durable-objects-code-update-mode", "later"],
			error: /Invalid values:\s+Argument: durable-objects-code-update-mode/,
		},
	])(
		"rejects $flags before building or uploading",
		async ({ flags, error }) => {
			const upload = mockWorkerUpload();

			await expect(runCf(["deploy", ...flags])).rejects.toThrow(error);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(upload.metadata).toBeUndefined();
		}
	);
});
