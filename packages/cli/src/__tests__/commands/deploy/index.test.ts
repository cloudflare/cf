import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as clack from "@clack/prompts";
import { getCfConfigPath } from "@cloudflare/workers-auth/cf";
import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import * as interactive from "../../../lib/interactive.js";
import { makeExecutable, nodeScript } from "../../helpers/executable.js";
import { createMockDeployContext } from "../../helpers/mock-deploy-context.js";
import { createFetchResult, msw, setupMsw } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";
import {
	ACCOUNT_ID,
	buildDelegateWasCalled,
	captureDeployment,
	mockDefaultHandlers,
	mockExistingWorker,
	mockWorkerUpload,
	readBuildDelegateArgv,
	readBuildDelegateEnvironment,
	recordRequests,
	readDockerCommands,
	seedBuildDelegate,
	seedDockerMock,
	buildOutputRootConfig,
	workerConfig,
} from "./helpers.js";
import type * as DeployHelpers from "@cloudflare/deploy-helpers";

vi.mock("@clack/prompts", async (importOriginal) => ({
	...(await importOriginal<typeof clack>()),
	confirm: vi.fn(),
}));

vi.mock("../../../lib/deploy-context.js", () => ({
	createDeployContext: (authToken: string) =>
		createMockDeployContext(authToken),
}));

const deployHelpers = vi.hoisted(() => ({ deploy: vi.fn() }));

vi.mock("@cloudflare/deploy-helpers", async (importOriginal) => {
	const actual = await importOriginal<typeof DeployHelpers>();
	deployHelpers.deploy.mockImplementation(actual.deploy);
	return { ...actual, deploy: deployHelpers.deploy };
});

describe("cf deploy", () => {
	setupMsw();
	runInTempDir();
	const std = mockConsoleMethods();

	afterEach(() => {
		vi.restoreAllMocks();
	});
	beforeEach(async () => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", ACCOUNT_ID);
		mockDefaultHandlers();
		await seedBuildDelegate();
	});

	describe("simple worker", () => {
		it("builds and deploys through native Vite without a framework command", async () => {
			const upload = mockWorkerUpload();
			await seed({
				"package.json": JSON.stringify({
					devDependencies: {
						"@cloudflare/vite-plugin": "^2.0.0",
						wrangler: "^4.136.0",
					},
				}),
				"node_modules/@cloudflare/vite-plugin/package.json": JSON.stringify({
					name: "@cloudflare/vite-plugin",
					version: "2.0.0",
				}),
				"cloudflare.config.ts": "export default {};",
				"vite.config.ts": `import { cloudflare } from '@cloudflare/vite-plugin'; export default { plugins: [cloudflare()] };`,
				"node_modules/vite/package.json": JSON.stringify({
					name: "vite",
					version: "8.1.0",
					bin: { vite: "bin/vite.js" },
				}),
				"node_modules/vite/bin/vite.js": nodeScript(
					'require("node:fs").writeFileSync("vite-argv.out", JSON.stringify(process.argv.slice(2)));'
				),
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: false, mode: "staging" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});
			makeExecutable("node_modules/vite/bin/vite.js");

			const { exitCode } = await runCf(["deploy", "--mode", "staging"]);

			expect(exitCode).toBe(0);
			expect(JSON.parse(readFileSync("vite-argv.out", "utf8"))).toEqual([
				"build",
				"--mode",
				"staging",
			]);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(upload.metadata?.main_module).toBe("index.js");
		});

		it.each([
			["D1", { type: "d1", name: "my-database" }, "database_id"],
			["R2", { type: "r2" }, "bucket_name"],
		])(
			"rejects an unconfigured %s binding with --no-provision",
			async (_resource, binding, missingField) => {
				const requests = recordRequests();
				const upload = mockWorkerUpload();
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({ env: { MY_BINDING: binding } }),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default {}",
				});

				await expect(
					runCf(["deploy", "--prebuilt", "--no-provision"])
				).rejects.toThrow(missingField);
				expect(upload.metadata).toBeUndefined();
				expect(
					requests.some((request) =>
						/\/d1\/database|\/r2\/buckets/.test(request)
					)
				).toBe(false);
			}
		);

		it.each([
			{ command: "deploy", args: ["deploy"] },
			{ command: "versions create", args: ["workers", "versions", "create"] },
		])(
			"shows the full R2 provisioning conflict for an EU bucket during $command",
			async ({ args, command }) => {
				if (command === "versions create") {
					mockExistingWorker();
				}
				msw.use(
					http.get("*/accounts/:accountId/r2/buckets", () =>
						HttpResponse.json(createFetchResult({ buckets: [] }))
					),
					http.post("*/accounts/:accountId/r2/buckets", () =>
						HttpResponse.json(
							createFetchResult(null, false, [
								{ code: 10004, message: "Bucket already exists." },
							]),
							{ status: 409 }
						)
					)
				);
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({
							env: { FILES: { type: "r2", jurisdiction: "eu" } },
						}),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default {}",
				});

				await expect(runCf([...args, "--prebuilt"])).rejects
					.toMatchInlineSnapshot(`
			[Error: Couldn't provision R2 Bucket binding "FILES" for Worker "test-worker".
			The R2 Bucket "test-worker-files" already exists. A previous deploy may have created it before the Worker upload failed.

			Look for it with \`cf r2 buckets get test-worker-files --cf-r2-jurisdiction eu\`

			If this is the R2 Bucket you want, set 'name' to "test-worker-files" on the "FILES" binding in your project config. Otherwise, set a valid, unused name. Then retry your command.]
		`);
			}
		);

		it("deploys a configured binding with --no-provision", async () => {
			const requests = recordRequests();
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						env: {
							MY_DB: { type: "d1", name: "my-db", id: "d1-db-id-123" },
						},
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default {}",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--prebuilt",
				"--no-provision",
			]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.bindings).toContainEqual({
				name: "MY_DB",
				type: "d1",
				database_id: "d1-db-id-123",
			});
			expect(requests.some((request) => request.includes("/d1/database"))).toBe(
				false
			);
		});

		it("loads dotenv values after the delegated build", async () => {
			vi.stubEnv("CLOUDFLARE_API_TOKEN", undefined);
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
			let valueDuringApiRequest: string | undefined;
			let authorizationDuringApiRequest: string | null = null;
			mockWorkerUpload(
				{},
				{
					onRequest: (request) => {
						valueDuringApiRequest = process.env.CLOUDFLARE_ACCOUNT_ID;
						authorizationDuringApiRequest =
							request.headers.get("authorization");
					},
				}
			);
			await seed({
				".env": [
					"CLOUDFLARE_API_TOKEN=file-token",
					`CLOUDFLARE_ACCOUNT_ID=${ACCOUNT_ID}`,
				].join("\n"),
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy"]);

			expect(exitCode).toBe(0);
			expect(readBuildDelegateEnvironment()).toBe("");
			expect(valueDuringApiRequest).toBe(ACCOUNT_ID);
			expect(authorizationDuringApiRequest).toBe("Bearer file-token");
			expect(process.env.CLOUDFLARE_ACCOUNT_ID).toBeUndefined();
		});

		it.each([
			{
				name: "prebuilt output when --mode is omitted",
				flags: ["--prebuilt"],
				recordedMode: "staging",
				buildArgv: undefined,
			},
			{
				// Vite records its default "production" mode when --mode is omitted.
				name: "a delegated build's default mode",
				flags: [],
				recordedMode: "production",
				buildArgv: ["build"],
			},
		])(
			"loads dotenv files for the recorded mode of $name",
			async ({ flags, recordedMode, buildArgv }) => {
				vi.stubEnv("CLOUDFLARE_API_TOKEN", undefined);
				vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
				let uploadRequest:
					| { account: string | undefined; authorization: string | null }
					| undefined;
				mockWorkerUpload(
					{},
					{
						onRequest: (request) => {
							uploadRequest = {
								account: new URL(request.url).pathname.match(
									/\/accounts\/([^/]+)\//
								)?.[1],
								authorization: request.headers.get("authorization"),
							};
						},
					}
				);
				await seed({
					".env": [
						"CLOUDFLARE_API_TOKEN=default-token",
						"CLOUDFLARE_ACCOUNT_ID=default-account",
					].join("\n"),
					// The token is only in .env, so it must be merged with the
					// mode file rather than replaced by it.
					[`.env.${recordedMode}`]: `CLOUDFLARE_ACCOUNT_ID=${recordedMode}-account`,
					".cloudflare/output/v1/config.json": buildOutputRootConfig({
						buildContext: { isPreview: false, mode: recordedMode },
					}),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig(),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				const { exitCode } = await runCf(["deploy", ...flags]);

				expect(exitCode).toBe(0);
				if (buildArgv === undefined) {
					expect(buildDelegateWasCalled()).toBe(false);
				} else {
					expect(readBuildDelegateArgv()).toEqual(buildArgv);
				}
				expect(uploadRequest).toEqual({
					account: `${recordedMode}-account`,
					authorization: "Bearer default-token",
				});
				expect(process.env.CLOUDFLARE_ACCOUNT_ID).toBeUndefined();
			}
		);

		it("deploys a single ESM module", async () => {
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy"]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.main_module).toBe("index.js");
			expect(upload.metadata?.compatibility_date).toBe("2025-01-01");
			expect(upload.modules).toContain("index.js");
			expect(std.out).toContain("Deployed");
			expect(std.out).toContain("test-worker");
		});

		it.each([undefined, 1])(
			"accepts a null-version upload with initial exit code %s",
			async (initialExitCode) => {
				const upload = mockWorkerUpload({}, { deploymentId: null });
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig(),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				const success = vi
					.spyOn(clack.log, "success")
					.mockImplementation(() => {});
				const previousExitCode = process.exitCode;
				try {
					process.exitCode = initialExitCode;
					const { exitCode } = await runCf(["deploy", "--prebuilt"]);

					expect(exitCode).toBe(0);
					expect(process.exitCode).toBe(initialExitCode);
					expect(upload.metadata?.main_module).toBe("index.js");
					expect(std.out).toContain("Deployed");
					expect(success).toHaveBeenCalledWith(
						"Deploy complete",
						expect.objectContaining({ output: process.stderr })
					);
				} finally {
					process.exitCode = previousExitCode;
					success.mockRestore();
				}
			}
		);

		it("deploys a standard Container from Build Output", async () => {
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			const upload = mockWorkerUpload();
			let application: Record<string, unknown> | undefined;
			msw.use(
				http.get(
					"*/accounts/:accountId/workers/durable_objects/namespaces",
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									id: "namespace-id",
									class: "ContainerDO",
									script: "test-worker",
									use_sqlite: true,
								},
							])
						)
				),
				http.get("*/accounts/:accountId/containers/applications", () =>
					HttpResponse.json(createFetchResult([]))
				),
				http.get("*/accounts/:accountId/containers/me", () =>
					HttpResponse.json(
						createFetchResult({
							external_account_id: ACCOUNT_ID,
							limits: { disk_mb_per_deployment: 2000 },
						})
					)
				),
				http.post(
					"*/accounts/:accountId/containers/applications",
					async ({ request }) => {
						application = (await request.json()) as Record<string, unknown>;
						return HttpResponse.json(createFetchResult(application));
					}
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { reference: "registry.cloudflare.com/api:latest" },
						maxInstances: 2,
					}),
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.containers).toEqual([
				{ name: "api-container", class_name: "ContainerDO" },
			]);
			expect(application).toMatchObject({
				name: "api-container",
				max_instances: 2,
				durable_objects: { namespace_id: "namespace-id" },
			});
			expect(readDockerCommands()).toEqual([]);
		});

		it("pushes an already-built local Container image from Build Output", async () => {
			const upload = mockWorkerUpload();
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			let application: Record<string, unknown> | undefined;
			let registryCredentialUrl: string | undefined;
			msw.use(
				http.get(
					"*/accounts/:accountId/workers/durable_objects/namespaces",
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									id: "namespace-id",
									class: "ContainerDO",
									script: "test-worker",
									use_sqlite: true,
								},
							])
						)
				),
				http.get("*/accounts/:accountId/containers/applications", () =>
					HttpResponse.json(createFetchResult([]))
				),
				http.get("*/accounts/:accountId/containers/me", () =>
					HttpResponse.json(
						createFetchResult({
							external_account_id: ACCOUNT_ID,
							limits: { disk_mb_per_deployment: 2000 },
						})
					)
				),
				http.post("*/registries/:domain/credentials", ({ request }) => {
					registryCredentialUrl = request.url;
					return HttpResponse.json(
						createFetchResult({
							account_id: ACCOUNT_ID,
							registry_host: "registry.cloudflare.com",
							username: "v1",
							password: "test-password",
						})
					);
				}),
				http.post(
					"*/accounts/:accountId/containers/applications",
					async ({ request }) => {
						application = (await request.json()) as Record<string, unknown>;
						return HttpResponse.json(createFetchResult(application));
					}
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					settings: {
						complianceRegion: "fedramp-high",
					},
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { localReference: "api-container:built-by-wrangler" },
						maxInstances: 2,
					}),
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.containers).toEqual([
				{ name: "api-container", class_name: "ContainerDO" },
			]);
			const dockerCommands = readDockerCommands();
			expect(dockerCommands).toContain(
				"image inspect api-container:built-by-wrangler --format {{ json .RepoDigests }}"
			);
			expect(dockerCommands).toContain(
				`tag api-container:built-by-wrangler registry.fed.cloudflare.com/${ACCOUNT_ID}/api-container:test`
			);
			expect(dockerCommands).toContain(
				`push registry.fed.cloudflare.com/${ACCOUNT_ID}/api-container:test`
			);
			expect(dockerCommands).not.toContain(
				"image rm api-container:built-by-wrangler"
			);
			expect(registryCredentialUrl).toMatch(
				/^https:\/\/api\.fed\.cloudflare\.com\/client\/v4\//
			);
			expect(application).toMatchObject({
				name: "api-container",
				configuration: {
					image: `registry.fed.cloudflare.com/${ACCOUNT_ID}/api-container@sha256:${"d".repeat(64)}`,
				},
			});
		});

		it("retains a local Container image when its registry push fails", async () => {
			mockWorkerUpload();
			vi.stubEnv(
				"WRANGLER_DOCKER_BIN",
				await seedDockerMock({ failPush: true })
			);
			msw.use(
				http.get(
					"*/accounts/:accountId/workers/durable_objects/namespaces",
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									id: "namespace-id",
									class: "ContainerDO",
									script: "test-worker",
									use_sqlite: true,
								},
							])
						)
				),
				http.get("*/accounts/:accountId/containers/applications", () =>
					HttpResponse.json(createFetchResult([]))
				),
				http.get("*/accounts/:accountId/containers/me", () =>
					HttpResponse.json(
						createFetchResult({
							external_account_id: ACCOUNT_ID,
							limits: { disk_mb_per_deployment: 2000 },
						})
					)
				),
				http.post("*/registries/:domain/credentials", () =>
					HttpResponse.json(
						createFetchResult({
							account_id: ACCOUNT_ID,
							registry_host: "registry.cloudflare.com",
							username: "v1",
							password: "test-password",
						})
					)
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { localReference: "api-container:built-by-vite" },
						maxInstances: 1,
					}),
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow();
			const dockerCommands = readDockerCommands();
			expect(dockerCommands).toContain(
				`tag api-container:built-by-vite registry.cloudflare.com/${ACCOUNT_ID}/api-container:test`
			);
			expect(dockerCommands).toContain(
				`push registry.cloudflare.com/${ACCOUNT_ID}/api-container:test`
			);
			expect(dockerCommands).not.toContain(
				"image rm api-container:built-by-vite"
			);
		});

		it.each([
			{ condition: "after pushing it", remoteImageExists: false },
			{ condition: "when it already exists remotely", remoteImageExists: true },
		])(
			"retains a local Container image $condition when application deployment fails",
			async ({ remoteImageExists }) => {
				mockWorkerUpload();
				vi.stubEnv(
					"WRANGLER_DOCKER_BIN",
					await seedDockerMock({ remoteImageExists })
				);
				msw.use(
					http.get(
						"*/accounts/:accountId/workers/durable_objects/namespaces",
						() =>
							HttpResponse.json(
								createFetchResult([
									{
										id: "namespace-id",
										class: "ContainerDO",
										script: "test-worker",
										use_sqlite: true,
									},
								])
							)
					),
					http.get("*/accounts/:accountId/containers/applications", () =>
						HttpResponse.json(createFetchResult([]))
					),
					http.get("*/accounts/:accountId/containers/me", () =>
						HttpResponse.json(
							createFetchResult({
								external_account_id: ACCOUNT_ID,
								limits: { disk_mb_per_deployment: 2000 },
							})
						)
					),
					http.post("*/registries/:domain/credentials", () =>
						HttpResponse.json(
							createFetchResult({
								account_id: ACCOUNT_ID,
								registry_host: "registry.cloudflare.com",
								username: "v1",
								password: "test-password",
							})
						)
					),
					http.post("*/accounts/:accountId/containers/applications", () =>
						HttpResponse.json(
							createFetchResult(null, false, [
								{ code: 1000, message: "application deployment failed" },
							]),
							{ status: 500 }
						)
					)
				);

				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({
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
						JSON.stringify({
							name: "api-container",
							image: { localReference: "api-container:built-by-vite" },
							maxInstances: 1,
						}),
				});

				await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow();
				const dockerCommands = readDockerCommands();
				if (remoteImageExists) {
					expect(dockerCommands).not.toContain(
						`push registry.cloudflare.com/${ACCOUNT_ID}/api-container:test`
					);
				} else {
					expect(dockerCommands).toContain(
						`push registry.cloudflare.com/${ACCOUNT_ID}/api-container:test`
					);
				}
				expect(dockerCommands).not.toContain(
					"image rm api-container:built-by-vite"
				);
			}
		);

		it("retains a local Container image when the Worker upload fails", async () => {
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			mockWorkerUpload();
			msw.use(
				http.put("*/accounts/:accountId/workers/scripts/:scriptName", () =>
					HttpResponse.json(
						createFetchResult(null, false, [
							{ code: 1000, message: "upload failed" },
						]),
						{ status: 500 }
					)
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { localReference: "api-container:built-by-vite" },
						maxInstances: 1,
					}),
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow(
				"A request to the Cloudflare API"
			);
			expect(readDockerCommands()).toEqual([]);
		});

		it("preserves Container metadata without applying it for --containers-rollout=none", async () => {
			const upload = mockWorkerUpload();
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			let applicationRequests = 0;
			msw.use(
				http.all("*/accounts/:accountId/containers/applications", () => {
					applicationRequests++;
					return HttpResponse.json(createFetchResult([]));
				})
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { localReference: "api-container:built-by-vite" },
						maxInstances: 2,
					}),
			});

			const { exitCode } = await runCf([
				"deploy",
				"--prebuilt",
				"--containers-rollout=none",
			]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.containers).toEqual([
				{ name: "api-container", class_name: "ContainerDO" },
			]);
			expect(applicationRequests).toBe(0);
			expect(readDockerCommands()).toEqual([]);
		});

		it("runs build before deploying and forwards mode", async () => {
			mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: false, mode: "staging" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--mode", "staging"]);

			expect(exitCode).toBe(0);
			expect(readBuildDelegateArgv()).toEqual(["build", "--mode", "staging"]);
		});

		it("rejects build output produced for a different mode before API requests", async () => {
			let apiRequestCalled = false;
			msw.use(
				http.all("*", () => {
					apiRequestCalled = true;
					return HttpResponse.json(createFetchResult({}));
				})
			);
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: false, mode: "production" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(runCf(["deploy", "--mode", "staging"])).rejects.toThrow(
				'The Build Output was created with mode "production", but this command requested mode "staging". To use the existing Build Output, rerun with "--mode production". To deploy in staging mode, rebuild with "--mode staging" before deploying.'
			);

			expect(readBuildDelegateArgv()).toEqual(["build", "--mode", "staging"]);
			expect(apiRequestCalled).toBe(false);
		});

		it("skips build when --prebuilt is passed", async () => {
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
			const requests = recordRequests();
			mockWorkerUpload();
			await seed({
				"cloudflare.config.ts": `export default () => { throw new Error("Project config should not be reevaluated"); };`,
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					settings: {
						accountId: "built-account",
						complianceRegion: "fedramp-high",
					},
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(
				requests.some((request) => request.includes("/accounts/built-account/"))
			).toBe(true);
		});

		it("deploys valid Build Output from an OpenNext project without preparing it", async () => {
			const upload = mockWorkerUpload();
			const openNextBin = "node_modules/.bin/opennextjs-cloudflare";
			await seed({
				"package.json": JSON.stringify({
					name: "opennext-project",
					dependencies: { next: "^15.5.0", "@opennextjs/cloudflare": "^1.0.0" },
					scripts: { build: "opennextjs-cloudflare build" },
				}),
				"package-lock.json": "{}",
				[openNextBin]: nodeScript(
					'require("node:fs").writeFileSync("opennext-invoked.out", "");'
				),
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({ name: "prebuilt-worker" }),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});
			makeExecutable(openNextBin, { npmBin: true });

			await expect(runCf(["deploy", "--prebuilt"])).resolves.toEqual({
				exitCode: 0,
			});
			expect(upload.scriptName).toBe("prebuilt-worker");
			expect(existsSync("opennext-invoked.out")).toBe(false);
			expect(existsSync("cloudflare.config.ts")).toBe(false);
			expect(buildDelegateWasCalled()).toBe(false);
		});

		it.each([{ flags: [] }, { flags: ["--dry-run"] }])(
			"rejects a different CLOUDFLARE_ACCOUNT_ID before API requests with --prebuilt $flags",
			async ({ flags }) => {
				vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "env-account");
				const requests = recordRequests();
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig({
						settings: { accountId: "built-account" },
					}),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig(),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				await expect(runCf(["deploy", "--prebuilt", ...flags])).rejects.toThrow(
					'The Build Output targets account "built-account", but `CLOUDFLARE_ACCOUNT_ID` is "env-account" in your environment. To deploy to "built-account", unset it or set it to "built-account". To deploy to "env-account", set `accountId` to "env-account" in your config file or remove it, then rebuild.'
				);

				expect(requests).toEqual([]);
			}
		);

		it("rejects a CLOUDFLARE_COMPLIANCE_REGION from dotenv that differs from the Build Output region", async () => {
			vi.stubEnv("CLOUDFLARE_COMPLIANCE_REGION", undefined);
			const requests = recordRequests();
			await seed({
				".env": "CLOUDFLARE_COMPLIANCE_REGION=public",
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					settings: { complianceRegion: "fedramp-high" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow(
				'The Build Output targets compliance region "fedramp-high", but `CLOUDFLARE_COMPLIANCE_REGION` is "public" in .env. To deploy to "fedramp-high", remove it from .env or set it to "fedramp_high". To deploy to "public", set `complianceRegion` to "public" in your config file or remove it, then rebuild.'
			);

			expect(requests).toEqual([]);
		});

		it("deploys when CLOUDFLARE_ACCOUNT_ID matches the Build Output account", async () => {
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "built-account");
			const requests = recordRequests();
			mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					settings: { accountId: "built-account" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(
				requests.some((request) => request.includes("/accounts/built-account/"))
			).toBe(true);
		});

		it("selects an account without rereading config when output omits it", async () => {
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "env-account");
			const requests = recordRequests();
			const upload = mockWorkerUpload();
			await seed({
				"cloudflare.config.ts": `export default () => { throw new Error("Project config should not be reevaluated"); };`,
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: false, mode: "staging" },
					settings: {
						complianceRegion: "fedramp-high",
					},
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(upload.metadata?.main_module).toBe("index.js");
			expect(
				requests.some((request) => request.includes("/accounts/env-account/"))
			).toBe(true);
		});

		it("rejects Preview Build Output", async () => {
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: true, mode: "staging" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow(
				"Run cf previews deploy --prebuilt --mode staging instead"
			);
		});

		it("deploys the Worker selected by --worker", async () => {
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
				".cloudflare/output/v1/workers/api/worker.config.json": workerConfig({
					name: "api",
					mainModule: "api.js",
					modules: { "api.js": { type: "esm" } },
				}),
				".cloudflare/output/v1/workers/api/bundle/api.js":
					"export default { fetch() { return new Response('api'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--worker", "api"]);

			expect(exitCode).toBe(0);
			expect(upload.scriptName).toBe("api");
			expect(upload.metadata?.main_module).toBe("api.js");
			expect(upload.modules).toEqual(["api.js"]);
		});

		it.each([
			{ case: "prebuilt", args: ["deploy", "--prebuilt"] },
			{ case: "built", args: ["deploy"] },
		])(
			"deploys $case output to CLOUDFLARE_CI_OVERRIDE_WORKER_NAME",
			async ({ args }) => {
				vi.stubEnv("CLOUDFLARE_CI_OVERRIDE_WORKER_NAME", "dashboard-worker");
				const warn = vi.spyOn(clack.log, "warn");
				const upload = mockWorkerUpload();
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({ name: "config-worker" }),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				const { exitCode } = await runCf(args);

				expect(exitCode).toBe(0);
				expect(upload.scriptName).toBe("dashboard-worker");
				expect(warn).toHaveBeenCalledWith(
					'Failed to match Worker name. Your config file is using the Worker name "config-worker", but the CI system expected "dashboard-worker". Overriding using the CI provided Worker name.',
					expect.anything()
				);
				expect(deployHelpers.deploy).toHaveBeenLastCalledWith(
					expect.objectContaining({
						name: "dashboard-worker",
						workerNameOverridden: true,
					}),
					expect.anything(),
					expect.anything(),
					expect.anything()
				);
			}
		);

		it.each(["WRANGLER_CI_MATCH_TAG", "CLOUDFLARE_CI_MATCH_WORKER_TAG"])(
			"matches %s against the Worker named by CLOUDFLARE_CI_OVERRIDE_WORKER_NAME",
			async (tagVariable) => {
				vi.stubEnv("CLOUDFLARE_CI_OVERRIDE_WORKER_NAME", "dashboard-worker");
				vi.stubEnv(tagVariable, "existing-tag");
				const requests = recordRequests();
				mockExistingWorker();
				const upload = mockWorkerUpload();
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({ name: "config-worker" }),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				const { exitCode } = await runCf(["deploy", "--prebuilt"]);

				expect(exitCode).toBe(0);
				expect(upload.scriptName).toBe("dashboard-worker");
				const workerLookups = requests.filter((request) =>
					/^GET .*\/workers\/(services|workers)\/[^/]+$/.test(request)
				);
				expect(workerLookups.length).toBeGreaterThan(0);
				for (const lookup of workerLookups) {
					expect(lookup).toMatch(
						/\/workers\/(services|workers)\/dashboard-worker$/
					);
				}
				expect(process.env.WRANGLER_CI_MATCH_TAG).toBe(
					tagVariable === "WRANGLER_CI_MATCH_TAG" ? "existing-tag" : undefined
				);
			}
		);

		it("rejects a Worker whose tag differs from CLOUDFLARE_CI_MATCH_WORKER_TAG", async () => {
			vi.stubEnv("CLOUDFLARE_CI_MATCH_WORKER_TAG", "other-tag");
			const upload = mockWorkerUpload();
			mockExistingWorker();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow(
				"must match the name of your Worker"
			);
			expect(upload.scriptName).toBeUndefined();
			expect(process.env.WRANGLER_CI_MATCH_TAG).toBeUndefined();
		});

		it("does not warn or report an override when the names match", async () => {
			vi.stubEnv("CLOUDFLARE_CI_OVERRIDE_WORKER_NAME", "test-worker");
			const warn = vi.spyOn(clack.log, "warn");
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(upload.scriptName).toBe("test-worker");
			expect(warn).not.toHaveBeenCalledWith(
				expect.stringContaining("Failed to match Worker name"),
				expect.anything()
			);
			expect(deployHelpers.deploy).toHaveBeenLastCalledWith(
				expect.objectContaining({ workerNameOverridden: false }),
				expect.anything(),
				expect.anything(),
				expect.anything()
			);
		});

		it("applies CLOUDFLARE_CI_OVERRIDE_WORKER_NAME only to the Worker selected by --worker", async () => {
			vi.stubEnv("CLOUDFLARE_CI_OVERRIDE_WORKER_NAME", "dashboard-api");
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
				".cloudflare/output/v1/workers/api/worker.config.json": workerConfig({
					name: "api",
					mainModule: "api.js",
					modules: { "api.js": { type: "esm" } },
				}),
				".cloudflare/output/v1/workers/api/bundle/api.js":
					"export default { fetch() { return new Response('api'); } }",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--prebuilt",
				"--worker",
				"api",
			]);

			expect(exitCode).toBe(0);
			expect(upload.scriptName).toBe("dashboard-api");
			expect(upload.modules).toEqual(["api.js"]);
		});

		it("deploys only the Containers referenced by the selected Worker", async () => {
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			const upload = mockWorkerUpload();
			const applications: Record<string, unknown>[] = [];
			msw.use(
				http.get(
					"*/accounts/:accountId/workers/durable_objects/namespaces",
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									id: "namespace-id",
									class: "ApiContainer",
									script: "api",
									use_sqlite: true,
								},
							])
						)
				),
				http.get("*/accounts/:accountId/containers/applications", () =>
					HttpResponse.json(createFetchResult([]))
				),
				http.get("*/accounts/:accountId/containers/me", () =>
					HttpResponse.json(
						createFetchResult({
							external_account_id: ACCOUNT_ID,
							limits: { disk_mb_per_deployment: 2000 },
						})
					)
				),
				http.post(
					"*/accounts/:accountId/containers/applications",
					async ({ request }) => {
						const application = (await request.json()) as Record<
							string,
							unknown
						>;
						applications.push(application);
						return HttpResponse.json(createFetchResult(application));
					}
				)
			);
			const containerExport = (container: string) => ({
				type: "durable-object",
				storage: "sqlite",
				container,
			});
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						exports: { WebContainer: containerExport("web-container") },
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export class WebContainer {}; export default {};",
				".cloudflare/output/v1/workers/api/worker.config.json": workerConfig({
					name: "api",
					exports: { ApiContainer: containerExport("api-container") },
				}),
				".cloudflare/output/v1/workers/api/bundle/index.js":
					"export class ApiContainer {}; export default {};",
				".cloudflare/output/v1/containers/web/container.config.json":
					JSON.stringify({
						name: "web-container",
						image: { reference: "registry.cloudflare.com/web:latest" },
					}),
				".cloudflare/output/v1/containers/api/container.config.json":
					JSON.stringify({
						name: "api-container",
						image: { reference: "registry.cloudflare.com/api:latest" },
					}),
			});

			const { exitCode } = await runCf([
				"deploy",
				"--prebuilt",
				"--worker",
				"api",
			]);

			expect(exitCode).toBe(0);
			expect(upload.scriptName).toBe("api");
			expect(upload.metadata?.containers).toEqual([
				{ name: "api-container", class_name: "ApiContainer" },
			]);
			expect(applications).toEqual([
				expect.objectContaining({
					name: "api-container",
					durable_objects: { namespace_id: "namespace-id" },
				}),
			]);
		});

		it("rejects a repeated --worker", async () => {
			await expect(
				runCf(["deploy", "--prebuilt", "--worker", "api", "--worker", "web"])
			).rejects.toThrow("--worker can only be specified once.");
		});

		it("rejects an unknown --worker before API requests", async () => {
			let apiRequestCalled = false;
			msw.use(
				http.all("*", () => {
					apiRequestCalled = true;
					return HttpResponse.json(createFetchResult({}));
				})
			);
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(
				runCf(["deploy", "--prebuilt", "--worker", "missing"])
			).rejects.toThrow(
				'The Build Output has no Worker named "missing". Available Workers: test-worker (default).'
			);
			expect(apiRequestCalled).toBe(false);
		});

		it("deploys to a dispatch namespace", async () => {
			const upload = mockWorkerUpload({}, { dispatchNamespace: "test-ns" });
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--dispatch-namespace",
				"test-ns",
			]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.main_module).toBe("index.js");
			expect(upload.modules).toContain("index.js");
		});

		it("uploads secrets from a secrets file", async () => {
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
				"secrets.json": JSON.stringify({ API_TOKEN: "secret-value" }),
			});

			const { exitCode } = await runCf([
				"deploy",
				"--secrets-file",
				"secrets.json",
			]);

			expect(exitCode).toBe(0);
			const bindings = upload.metadata?.bindings as
				| Array<{ name: string; type: string }>
				| undefined;
			expect(bindings).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						name: "API_TOKEN",
						type: "secret_text",
					}),
				])
			);
		});
	});

	describe("multiple module types", () => {
		it("uploads all module types with correct mappings", async () => {
			const upload = mockWorkerUpload();
			const modules: Record<string, { type: string }> = {
				"index.js": { type: "esm" },
				"lib.cjs": { type: "cjs" },
				"data.bin": { type: "data" },
				"text.txt": { type: "text" },
				"helper.wasm": { type: "wasm" },
				"config.json": { type: "json" },
				"app.py": { type: "python" },
			};

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						modules,
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default {}",
				".cloudflare/output/v1/workers/default/bundle/lib.cjs":
					"module.exports = {}",
				".cloudflare/output/v1/workers/default/bundle/data.bin":
					"\u0000\u0001\u0002",
				".cloudflare/output/v1/workers/default/bundle/text.txt": "hello",
				".cloudflare/output/v1/workers/default/bundle/helper.wasm":
					"wasm-bytes",
				".cloudflare/output/v1/workers/default/bundle/config.json":
					'{"key":"value"}',
				".cloudflare/output/v1/workers/default/bundle/app.py": "pass",
			});

			const { exitCode } = await runCf(["deploy"]);

			expect(exitCode).toBe(0);
			expect(upload.modules).toContain("index.js");
			expect(upload.modules).toContain("lib.cjs");
			expect(upload.modules).toContain("data.bin");
			expect(upload.modules).toContain("text.txt");
			expect(upload.modules).toContain("helper.wasm");
			expect(upload.modules).toContain("config.json");
			expect(upload.modules).toContain("app.py");
			expect(std.out).toContain("Deployed");
		});
	});

	describe("source maps", () => {
		beforeEach(async () => {
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						modules: {
							"index.js": { type: "esm" },
							"index.js.map": { type: "sourcemap" },
						},
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default {}\n//# sourceMappingURL=index.js.map",
				".cloudflare/output/v1/workers/default/bundle/index.js.map":
					'{"version":3,"sources":[],"mappings":""}',
			});
		});

		it("uploads source maps", async () => {
			const upload = mockWorkerUpload();

			const { exitCode } = await runCf(["deploy", "--prebuilt"]);

			expect(exitCode).toBe(0);
			expect(upload.modules).toEqual(["index.js", "index.js.map"]);
		});

		it("omits source maps when deploying to a temporary account", async () => {
			vi.stubEnv("CLOUDFLARE_API_TOKEN", undefined);
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
			mkdirSync(getCfConfigPath(), { recursive: true });
			writeFileSync(
				join(getCfConfigPath(), "cloudflare-temporary-account.json"),
				JSON.stringify({
					account: {
						id: ACCOUNT_ID,
						name: "Temporary Account",
						apiToken: "temporary-account-token",
						expiresAt: "2999-01-01T00:00:00.000Z",
					},
					claim: {
						url: "https://dash.cloudflare.com/claim-preview",
						expiresAt: "2999-01-02T00:00:00.000Z",
					},
				})
			);
			const upload = mockWorkerUpload();

			const { exitCode } = await runCf([
				"deploy",
				"--prebuilt",
				"--temporary-account",
			]);

			expect(exitCode).toBe(0);
			expect(upload.modules).toEqual(["index.js"]);
		});
	});

	describe("complex config with many bindings", () => {
		it("deploys a worker with many binding types and triggers", async () => {
			const upload = mockWorkerUpload();
			let schedulesBody: unknown;
			msw.use(
				http.put(
					"*/accounts/:accountId/workers/scripts/:scriptName/schedules",
					async ({ request }) => {
						schedulesBody = await request.json();
						return HttpResponse.json(createFetchResult({ schedules: [] }));
					},
					{ once: true }
				)
			);

			msw.use(
				http.get(
					"*/accounts/:accountId/queues",
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									queue_id: "queue-id-123",
									queue_name: "my-queue",
								},
							])
						),
					{ once: false }
				),
				http.put(
					"*/accounts/:accountId/queues/:queueId/consumers",
					() => HttpResponse.json(createFetchResult({})),
					{ once: false }
				),
				http.post(
					"*/accounts/:accountId/queues/:queueId/consumers",
					() => HttpResponse.json(createFetchResult({})),
					{ once: false }
				),
				http.get(
					"*/accounts/:accountId/queues/:queueId/consumers",
					() => HttpResponse.json(createFetchResult([])),
					{ once: false }
				),
				http.get(
					"*/accounts/:accountId/workers/services/:scriptName",
					() =>
						HttpResponse.json(
							createFetchResult({
								id: "test-service-id",
								default_environment: {
									environment: "production",
									script: {
										tag: "existing-tag",
										last_deployed_from: "cf_cli",
									},
								},
							})
						),
					{ once: true }
				),
				http.get(
					"*/accounts/:accountId/workers/scripts/:scriptName/secrets",
					() =>
						HttpResponse.json(
							createFetchResult([{ name: "MY_SECRET", type: "secret_text" }])
						),
					{ once: true }
				),
				// Autoprovisioning probes whether the named R2 bucket already
				// exists; report that it does so it's deployed (connected) as-is
				// rather than provisioned.
				http.get(
					"*/accounts/:accountId/r2/buckets/:bucketName",
					({ params }) =>
						HttpResponse.json(
							createFetchResult({
								name: params.bucketName,
								creation_date: "2025-01-01T00:00:00.000Z",
							})
						),
					{ once: false }
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						compatibilityFlags: ["nodejs_compat"],
						env: {
							MY_KV: { type: "kv", id: "kv-ns-id-123" },
							MY_DB: {
								type: "d1",
								name: "my-d1",
								id: "d1-db-id-123",
							},
							MY_BUCKET: { type: "r2", name: "my-bucket" },
							MY_QUEUE: { type: "queue", name: "my-queue" },
							MY_DO: {
								type: "durable-object",
								worker: "do-worker",
								exportName: "MyDO",
							},
							MY_AI: { type: "ai" },
							MY_VEC: {
								type: "vectorize",
								name: "my-index",
							},
							MY_SECRET: { type: "secret" },
							MY_VAR: { type: "text", value: "hello" },
							MY_JSON: {
								type: "json",
								value: { key: "val" },
							},
							MY_SERVICE: {
								type: "worker",
								worker: "other-worker",
							},
							MY_AE: {
								type: "analytics-engine-dataset",
								name: "my-dataset",
							},
							MY_HYPER: {
								type: "hyperdrive",
								id: "hyper-config-id",
							},
						},
						triggers: [
							{ type: "scheduled", schedule: "*/5 * * * *" },
							{ type: "scheduled", schedule: "0 0 * * *" },
						],
						placement: { mode: "smart" },
						limits: { cpuMs: 50 },
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy"]);

			expect(exitCode).toBe(0);

			const bindings = upload.metadata?.bindings as
				| Array<{ type: string; name: string }>
				| undefined;
			expect(bindings).toBeDefined();

			const byName = Object.fromEntries(bindings!.map((b) => [b.name, b.type]));
			expect(byName.MY_KV).toBe("kv_namespace");
			expect(byName.MY_DB).toBe("d1");
			expect(byName.MY_BUCKET).toBe("r2_bucket");
			expect(byName.MY_QUEUE).toBe("queue");
			expect(byName.MY_DO).toBe("durable_object_namespace");
			expect(byName.MY_AI).toBe("ai");
			expect(byName.MY_VEC).toBe("vectorize");
			// For existing workers, secrets are inherited rather than re-sent
			expect(byName.MY_SECRET).toBe("inherit");
			expect(byName.MY_VAR).toBe("plain_text");
			expect(byName.MY_JSON).toBe("json");
			expect(byName.MY_SERVICE).toBe("service");
			expect(byName.MY_AE).toBe("analytics_engine");
			expect(byName.MY_HYPER).toBe("hyperdrive");

			expect(upload.metadata?.compatibility_flags).toContain("nodejs_compat");

			expect(schedulesBody).toEqual(
				expect.arrayContaining([
					expect.objectContaining({ cron: "*/5 * * * *" }),
					expect.objectContaining({ cron: "0 0 * * *" }),
				])
			);

			expect(std.out).toContain("Deployed");
		});
	});

	describe("re-deploy existing worker", () => {
		it.each(["--force", "-f"])(
			"uploads an API-managed Worker in CI with %s",
			async (forceFlag) => {
				const warn = vi.spyOn(clack.log, "warn").mockImplementation(() => {});
				try {
					const upload = mockWorkerUpload();
					mockExistingWorker({ lastDeployedFrom: "api" });
					await seed({
						".cloudflare/output/v1/config.json": buildOutputRootConfig(),
						".cloudflare/output/v1/workers/default/worker.config.json":
							workerConfig(),
						".cloudflare/output/v1/workers/default/bundle/index.js":
							"export default { fetch() { return new Response('ok'); } }",
					});

					const { exitCode } = await runCf(
						["deploy", "--prebuilt", forceFlag, "--quiet"],
						{
							CI: "true",
						}
					);

					expect(exitCode).toBe(0);
					expect(upload.metadata?.main_module).toBe("index.js");
					expect(warn).toHaveBeenCalledWith(
						"Using --force may overwrite conflicting remote Worker changes.",
						expect.objectContaining({ output: process.stderr })
					);
				} finally {
					warn.mockRestore();
				}
			}
		);

		it.each([
			{ quiet: false, initialExitCode: undefined },
			{ quiet: true, initialExitCode: undefined },
			{ quiet: false, initialExitCode: 1 },
		])(
			"aborts an API-managed Worker in CI with quiet=$quiet and initial exit code $initialExitCode",
			async ({ quiet, initialExitCode }) => {
				const upload = mockWorkerUpload();
				vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());

				msw.use(
					http.get(
						"*/accounts/:accountId/workers/services/:scriptName",
						() =>
							HttpResponse.json(
								createFetchResult({
									id: "test-service-id",
									default_environment: {
										environment: "production",
										script: {
											tag: "existing-tag",
											last_deployed_from: "api",
										},
									},
								})
							),
						{ once: true }
					)
				);

				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig({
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
						JSON.stringify({
							name: "api-container",
							image: { localReference: "api-container:built-by-vite" },
							maxInstances: 1,
						}),
				});

				const success = vi
					.spyOn(clack.log, "success")
					.mockImplementation(() => {});
				const previousExitCode = process.exitCode;
				try {
					process.exitCode = initialExitCode;
					const { exitCode } = await runCf(
						["deploy", ...(quiet ? ["--quiet"] : [])],
						{ CI: "true" }
					);

					// strict mode + non-interactive rejects the overwrite; no upload happens
					expect(exitCode).toBe(1);
					expect(process.exitCode).toBe(1);
					expect(upload.metadata).toBeUndefined();
					expect(std.err).toContain(
						"Aborting the upload operation because of conflicts. Rerun with `cf deploy --force` to override and upload anyway."
					);
					expect(std.err).not.toContain("--strict");
					expect(std.out).not.toContain("cf deploy --force");
					expect(success).not.toHaveBeenCalledWith(
						"Deploy complete",
						expect.anything()
					);
					expect(readDockerCommands()).toEqual([]);
				} finally {
					process.exitCode = previousExitCode;
					success.mockRestore();
				}
			}
		);
	});

	describe("active traffic split", () => {
		beforeEach(() => {
			vi.stubEnv("AI_AGENT", undefined);
			vi.stubEnv("CODEX_THREAD_ID", undefined);
		});

		it.each([
			{
				mode: "terminal decline",
				terminal: true,
				force: false,
				approved: false,
			},
			{
				mode: "terminal approval",
				terminal: true,
				force: false,
				approved: true,
			},
			{
				mode: "unattended refusal",
				terminal: false,
				force: false,
				approved: false,
			},
			{
				mode: "agent with terminal refusal",
				terminal: true,
				agent: true,
				force: false,
				approved: false,
			},
			{
				mode: "unattended force",
				terminal: false,
				force: true,
				approved: true,
			},
			{ mode: "terminal force", terminal: true, force: true, approved: true },
		])(
			"handles $mode before writing anything",
			async ({ terminal, agent, force, approved }) => {
				const unattended = !terminal || agent === true;
				vi.spyOn(interactive, "isAgenticOrNonInteractive").mockReturnValue(
					unattended
				);
				const confirm = vi
					.mocked(clack.confirm)
					.mockReset()
					.mockResolvedValue(approved);
				const warn = vi.spyOn(clack.log, "warn").mockImplementation(() => {});
				const success = vi
					.spyOn(clack.log, "success")
					.mockImplementation(() => {});
				const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);
				const requests = recordRequests();
				const upload = mockWorkerUpload();
				const deployment = captureDeployment();
				mockExistingWorker();
				const versions = [
					{ version_id: "old-version-one", percentage: 75 },
					{ version_id: "old-version-two", percentage: 25 },
				];
				msw.use(
					http.get(
						"*/accounts/:accountId/workers/scripts/:scriptName/deployments",
						() =>
							HttpResponse.json(
								createFetchResult({
									deployments: [{ id: "active-deployment", versions }],
								})
							)
					)
				);
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig(),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default {};",
				});

				const { exitCode } = await runCf(
					["deploy", "--prebuilt", ...(force ? ["--force"] : [])],
					{ AI_AGENT: agent ? "test-agent" : undefined }
				);

				expect(exitCode).toBe(approved ? 0 : 1);
				const warning =
					"Deploying will replace the active traffic split (old-version-one (75%), old-version-two (25%)) and send 100% of traffic to the new version.";
				if (!unattended && !force) {
					expect(confirm).toHaveBeenCalledExactlyOnceWith(
						expect.objectContaining({
							message: `${warning} Continue?`,
							initialValue: false,
						})
					);
				} else {
					expect(confirm).not.toHaveBeenCalled();
					expect(warn).toHaveBeenCalledWith(
						expect.stringContaining(warning),
						expect.anything()
					);
				}
				if (approved) {
					expect(upload.metadata).toBeDefined();
					expect(deployment.body?.versions).toEqual([
						{ version_id: "test-version-id", percentage: 100 },
					]);
				} else {
					expect(requests).toEqual([
						expect.stringMatching(/^GET .*\/deployments$/),
					]);
					expect(deployment.called).toBe(false);
					expect(success).not.toHaveBeenCalled();
					const message =
						"Deploy cancelled. The active traffic split is unchanged.";
					if (unattended) {
						expect(JSON.parse(String(stderr.mock.lastCall?.[0]))).toEqual({
							error: {
								kind: "cancelled",
								message: `${message} Pass --force to approve the replacement.`,
							},
						});
						expect(stderr).toHaveBeenCalledWith(
							expect.stringContaining("cf deploy --force")
						);
					} else {
						expect(std.err).toContain(message);
					}
				}
			}
		);

		it("does not promote the new version if the active split changes during upload", async () => {
			vi.spyOn(interactive, "isAgenticOrNonInteractive").mockReturnValue(false);
			const confirm = vi
				.mocked(clack.confirm)
				.mockReset()
				.mockResolvedValue(true);
			let activeDeploymentId = "initial-deployment";
			const upload = mockWorkerUpload(
				{},
				{
					onRequest: () => {
						activeDeploymentId = "intervening-deployment";
					},
				}
			);
			const deployment = captureDeployment();
			mockExistingWorker();
			msw.use(
				http.get(
					"*/accounts/:accountId/workers/scripts/:scriptName/deployments",
					() =>
						HttpResponse.json(
							createFetchResult({
								deployments: [
									{
										id: activeDeploymentId,
										versions: [
											{ version_id: "version-one", percentage: 75 },
											{ version_id: "version-two", percentage: 25 },
										],
									},
								],
							})
						)
				)
			);
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default {};",
			});

			await expect(runCf(["deploy", "--prebuilt"])).rejects.toThrow(
				"A different traffic split became active while deploying. No traffic was changed by this deploy. Rerun `cf deploy` to review the current rollout."
			);
			expect(confirm).toHaveBeenCalledOnce();
			expect(upload.metadata).toBeDefined();
			expect(deployment.called).toBe(false);
		});
	});

	describe("--dry-run", () => {
		it("keeps existing project files unchanged and skips the build when setup is needed", async () => {
			const packageJson = JSON.stringify({
				name: "astro-project",
				scripts: { deploy: "astro build && wrangler deploy" },
				dependencies: {
					astro: "7.3.5",
					"@astrojs/cloudflare": "14.3.3",
				},
				devDependencies: { cf: "1.0.0-beta.6", wrangler: "^4.142.0" },
			});
			const tsconfig = '{"include":["src/**/*"]}\n';
			const lockfile = "existing lockfile\n";
			const requests = recordRequests();
			await seed({
				"package.json": packageJson,
				"package-lock.json": lockfile,
				"tsconfig.json": tsconfig,
				"node_modules/astro/package.json": JSON.stringify({
					name: "astro",
					version: "7.3.5",
				}),
			});

			const { exitCode } = await runCf(["deploy", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(readFileSync("package.json", "utf8")).toBe(packageJson);
			expect(readFileSync("package-lock.json", "utf8")).toBe(lockfile);
			expect(readFileSync("tsconfig.json", "utf8")).toBe(tsconfig);
			expect(existsSync("public/.assetsignore")).toBe(false);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(requests).toEqual([]);
			expect(std.err).toContain("Autoconfig process run in dry-run mode");
		});

		it("does not upload the worker", async () => {
			const warn = vi.spyOn(clack.log, "warn").mockImplementation(() => {});
			const info = vi.spyOn(clack.log, "info").mockImplementation(() => {});
			try {
				const upload = mockWorkerUpload();
				await seed({
					".cloudflare/output/v1/config.json": buildOutputRootConfig(),
					".cloudflare/output/v1/workers/default/worker.config.json":
						workerConfig(),
					".cloudflare/output/v1/workers/default/bundle/index.js":
						"export default { fetch() { return new Response('ok'); } }",
				});

				const { exitCode } = await runCf(["deploy", "--dry-run", "--force"]);

				expect(exitCode).toBe(0);
				expect(upload.metadata).toBeUndefined();
				expect(std.out).toContain("--dry-run: exiting now.");
				expect(std.out).not.toContain("Deployed");
				expect(warn).not.toHaveBeenCalled();
				expect(info).toHaveBeenCalledWith(
					expect.stringContaining(
						"A real deploy would replace any active traffic split with a 100% rollout"
					),
					expect.anything()
				);
			} finally {
				warn.mockRestore();
				info.mockRestore();
			}
		});

		it("makes no API requests and needs no credentials", async () => {
			vi.stubEnv("CLOUDFLARE_API_TOKEN", undefined);
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
			const requests = recordRequests();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(requests).toEqual([]);
			expect(std.out).toContain("--dry-run: exiting now.");
		});

		it("does not remove local Container images", async () => {
			vi.stubEnv("WRANGLER_DOCKER_BIN", await seedDockerMock());
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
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
					JSON.stringify({
						name: "api-container",
						image: { localReference: "api-container:built-by-vite" },
						maxInstances: 1,
					}),
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(readDockerCommands()).toEqual([]);
		});

		it("still runs the build step", async () => {
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(buildDelegateWasCalled()).toBe(true);
		});

		it("skips build with --prebuilt --dry-run", async () => {
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--prebuilt", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(buildDelegateWasCalled()).toBe(false);
			expect(std.out).toContain("--dry-run: exiting now.");
		});

		it("does not deploy triggers", async () => {
			const deployment = captureDeployment();
			let schedulesCalled = false;
			msw.use(
				http.put(
					"*/accounts/:accountId/workers/scripts/:scriptName/schedules",
					() => {
						schedulesCalled = true;
						return HttpResponse.json(createFetchResult({ schedules: [] }));
					},
					{ once: true }
				)
			);

			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig({
						triggers: [{ type: "scheduled", schedule: "*/5 * * * *" }],
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy", "--dry-run"]);

			expect(exitCode).toBe(0);
			expect(deployment.called).toBe(false);
			expect(schedulesCalled).toBe(false);
			expect(std.out).toContain("--dry-run: exiting now.");
		});
	});

	describe("--tag and --message", () => {
		it("sends tag and message annotations in the version upload", async () => {
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--tag",
				"v1.0.0",
				"--message",
				"my deploy message",
			]);

			expect(exitCode).toBe(0);
			const annotations = upload.metadata?.annotations as
				| Record<string, string>
				| undefined;
			expect(annotations?.["workers/tag"]).toBe("v1.0.0");
			expect(annotations?.["workers/message"]).toBe("my deploy message");
		});

		it("sends deployment message annotation for existing workers", async () => {
			mockExistingWorker({ lastDeployedFrom: "cf_cli" });
			mockWorkerUpload();
			const deployment = captureDeployment();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--message",
				"my deploy message",
			]);

			expect(exitCode).toBe(0);
			expect(deployment.called).toBe(true);
			const annotations = deployment.body?.annotations as
				| Record<string, string>
				| undefined;
			expect(annotations?.["workers/message"]).toBe("my deploy message");
		});

		it("does not set annotations when neither flag is provided", async () => {
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf(["deploy"]);

			expect(exitCode).toBe(0);
			expect(upload.metadata?.annotations).toBeUndefined();
		});

		it("sends annotations via the versioned upload path for existing workers", async () => {
			mockExistingWorker({ lastDeployedFrom: "cf_cli" });
			const upload = mockWorkerUpload();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig(),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const { exitCode } = await runCf([
				"deploy",
				"--tag",
				"v2.0.0",
				"--message",
				"existing worker deploy",
			]);

			expect(exitCode).toBe(0);
			const annotations = upload.metadata?.annotations as
				| Record<string, string>
				| undefined;
			expect(annotations?.["workers/tag"]).toBe("v2.0.0");
			expect(annotations?.["workers/message"]).toBe("existing worker deploy");
		});
	});
});
