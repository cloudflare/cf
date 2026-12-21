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
	buildOutputRootConfig,
	mockContainerHandlers,
	mockDefaultHandlers,
	mockExistingWorker,
	mockWorkerUpload,
	readDockerCommands,
	seedBuildDelegate,
	seedDockerMock,
	workerConfig,
} from "./helpers.js";
import type { ContainerRequestCapture } from "./helpers.js";

vi.mock("../../../lib/deploy-context.js", () => ({
	createDeployContext: (authToken: string) =>
		createMockDeployContext(authToken),
}));

const localTag = "api-container:built-by-vite";
const digest = `sha256:${"d".repeat(64)}`;

async function seedContainer(container: Record<string, unknown>) {
	await seed({
		".cloudflare/output/v1/config.json": buildOutputRootConfig(),
		".cloudflare/output/v1/workers/default/worker.config.json": workerConfig({
			exports: {
				ContainerDO: {
					type: "durable-object",
					storage: "sqlite",
					container: "api-container",
				},
			},
		}),
		".cloudflare/output/v1/workers/default/bundle/index.js":
			"export class ContainerDO {}; export default {};",
		".cloudflare/output/v1/containers/api/container.config.json":
			JSON.stringify({ name: "api-container", ...container }),
	});
}

function readDockerPushes(): string[] {
	return readDockerCommands().filter((command) => command.startsWith("push "));
}

describe("Container image jurisdictions", () => {
	setupMsw();
	runInTempDir();
	mockConsoleMethods();

	let containerRequests: ContainerRequestCapture;

	beforeEach(async () => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", ACCOUNT_ID);
		vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
		await seedBuildDelegate();
		mockDefaultHandlers();
		containerRequests = mockContainerHandlers();
		mockExistingWorker();
	});

	describe.each([
		{ workflow: "deploy", command: ["deploy", "--prebuilt"] },
		{
			workflow: "version upload",
			command: ["workers", "versions", "create", "--prebuilt"],
		},
	])("Durable Object $workflow", ({ command }) => {
		it("pushes to and runs from the registry of a single jurisdiction", async () => {
			await seedContainer({
				schedulingPolicy: "durable-object",
				images: { app: { localReference: localTag, jurisdictions: ["eu"] } },
			});
			const upload = mockWorkerUpload();

			expect(await runCf(command)).toEqual({ exitCode: 0 });

			const image = `eu.registry.cloudflare.com/${ACCOUNT_ID}/api-container@${digest}`;
			expect(readDockerPushes()).toEqual([
				`push eu.registry.cloudflare.com/${ACCOUNT_ID}/${localTag}`,
			]);
			expect(containerRequests.preparedImages).toEqual([image]);
			expect(upload.metadata?.containers).toEqual([
				{
					name: "api-container",
					class_name: "ContainerDO",
					images: { app: image },
				},
			]);
		});

		it("runs an image in several registries from a reference without a registry host", async () => {
			await seedContainer({
				schedulingPolicy: "durable-object",
				images: {
					app: {
						localReference: localTag,
						jurisdictions: ["retail", "fedramp"],
					},
				},
			});
			const upload = mockWorkerUpload();

			expect(await runCf(command)).toEqual({ exitCode: 0 });

			expect(readDockerPushes()).toEqual([
				`push registry.cloudflare.com/${ACCOUNT_ID}/${localTag}`,
				`push frm.registry.cloudflare.com/${ACCOUNT_ID}/${localTag}`,
			]);
			expect(containerRequests.preparedImages).toEqual([
				`registry.cloudflare.com/${ACCOUNT_ID}/api-container@${digest}`,
				`frm.registry.cloudflare.com/${ACCOUNT_ID}/api-container@${digest}`,
			]);
			expect(upload.metadata?.containers).toEqual([
				{
					name: "api-container",
					class_name: "ContainerDO",
					images: { app: `${ACCOUNT_ID}/api-container@${digest}` },
				},
			]);
		});
	});

	it("pushes a standard Container's image to the registry of its jurisdiction", async () => {
		await seedContainer({
			image: { localReference: localTag },
			maxInstances: 2,
			constraints: { jurisdiction: "eu" },
		});
		mockWorkerUpload();

		expect(await runCf(["deploy", "--prebuilt"])).toEqual({ exitCode: 0 });

		expect(readDockerPushes()).toEqual([
			expect.stringMatching(
				new RegExp(`^push eu\\.registry\\.cloudflare\\.com/${ACCOUNT_ID}/`)
			),
		]);
		expect(containerRequests.applications).toEqual([
			expect.objectContaining({
				configuration: expect.objectContaining({
					image: `eu.registry.cloudflare.com/${ACCOUNT_ID}/api-container@${digest}`,
				}),
				constraints: expect.objectContaining({ jurisdiction: "eu" }),
			}),
		]);
	});
});
