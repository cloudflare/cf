import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
	convertToWranglerConfig,
	loadAndParseConfig,
} from "@cloudflare/config";
import { DEFAULT_COMPAT_DATE } from "@cloudflare/workers-utils";
import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { WORKER_TEMPLATE_DEV_DEPENDENCIES } from "../../commands/init/template.js";
import {
	generateWorkerTypes,
	TYPES_OUTPUT_PATH,
} from "../../commands/workers/types/generate.js";
import { getAuthToken } from "../../lib/auth-token.js";
import {
	configureProject,
	prepareProject,
	runProjectCommand,
} from "../../lib/autoconfig.js";
import { isEphemeralExecRun } from "../../lib/delegate.js";
import { prompt, select } from "../../lib/dialog.js";
import { isNonInteractiveOrCI } from "../../lib/interactive.js";
import { VERSION } from "../../version.js";
import {
	createFetchResult,
	server,
	setupMsw,
	TEST_BASE_URL,
} from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";
import type { DeployedBinding } from "../../commands/init/downloaded-exports.js";
import type {
	AutoConfigDetails,
	AutoConfigSummary,
} from "@cloudflare/autoconfig";

vi.mock("../../lib/autoconfig.js", { spy: true });
vi.mock("../../lib/auth-token.js", { spy: true });
vi.mock("../../lib/delegate.js", { spy: true });
vi.mock("../../lib/dialog.js", { spy: true });
vi.mock("../../lib/interactive.js", { spy: true });
vi.mock("../../commands/workers/types/generate.js", { spy: true });

const TEMPLATE_FILES = [
	".gitignore",
	"cloudflare.config.ts",
	"package.json",
	"src",
	"test",
	"tsconfig.json",
	"vite.config.ts",
	"vitest.config.ts",
];

const PNPM_USER_AGENT = "pnpm/10.27.0 npm/? node/v24.15.0 darwin arm64";

describe("cf init", () => {
	runInTempDir();
	const std = mockConsoleMethods();
	let stdout: () => string;
	let stderr: () => string;

	beforeEach(() => {
		vi.clearAllMocks();
		const joined = (stream: NodeJS.WriteStream) => {
			const write = vi.spyOn(stream, "write").mockImplementation(() => true);
			return () => write.mock.calls.map(([chunk]) => String(chunk)).join("");
		};
		stdout = joined(process.stdout);
		stderr = joined(process.stderr);
		vi.mocked(isNonInteractiveOrCI).mockReturnValue(true);
		vi.mocked(isEphemeralExecRun).mockReturnValue(false);
		vi.mocked(runProjectCommand).mockResolvedValue({ exitCode: 0 });
		vi.mocked(configureProject).mockResolvedValue({
			scripts: {},
			outputDir: ".",
		} satisfies AutoConfigSummary);
		vi.mocked(generateWorkerTypes).mockImplementation(async ({ configPath }) =>
			join(dirname(configPath), TYPES_OUTPUT_PATH)
		);
	});

	function readJson(path: string): Record<string, unknown> {
		return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
	}

	describe("help", () => {
		it("documents the directory positional and options", async () => {
			const result = await runCf(["init", "--help"]);

			expect(result.exitCode).toBe(0);
			expect(std.out).toContain("cf init [directory]");
			expect(std.out).toContain("--package-manager");
			expect(std.out.replace(/\s+/g, " ")).toContain(
				"--from-worker <worker-name>"
			);
			expect(std.out.replace(/\s+/g, " ")).toContain(
				"Directory to initialize; created when missing. Use . for the current directory. If omitted, defaults to the Worker name with --from-worker; otherwise prompts."
			);
		});
	});

	describe("Worker downloads", () => {
		setupMsw();
		const downloadedSource =
			'export default { fetch: () => new Response("from deployment") };';
		const wasm = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0);
		const versionId = "023e105f-2a42-4f8b-a1c1-73f6a2a30c0f";
		const downloadArgs = [
			"init",
			"--from-worker",
			"deployed-worker",
			"--no-install",
		];
		const authEnv = {
			CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
			CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
			CLOUDFLARE_API_TOKEN: "test-token",
		};
		const accountUrl = `${TEST_BASE_URL}/accounts/${authEnv.CLOUDFLARE_ACCOUNT_ID}`;

		function mockDownload({
			worker = "deployed-worker",
			returnedWorker = worker,
			additionalBindings = [],
			migrationTag,
			logpush,
			version = {},
			versionError,
			activeVersions = [{ version_id: versionId, percentage: 100 }],
		}: {
			worker?: string;
			returnedWorker?: string;
			additionalBindings?: DeployedBinding[];
			migrationTag?: string;
			logpush?: boolean;
			version?: Record<string, unknown>;
			versionError?: Response;
			activeVersions?: { version_id: string; percentage: number }[];
		} = {}) {
			const account = `${TEST_BASE_URL}/accounts/${authEnv.CLOUDFLARE_ACCOUNT_ID}`;
			const service = `${account}/workers/services/${worker}`;
			const script = `${account}/workers/scripts/${worker}`;
			const result = (value: unknown) =>
				HttpResponse.json(createFetchResult(value));
			const fetchVersion = vi.fn(
				() =>
					versionError ??
					result({
						main_module: "./worker.js",
						modules: [
							{
								name: "worker.js",
								content_base64:
									Buffer.from(downloadedSource).toString("base64"),
							},
							{
								name: "modules/extra.js",
								content_base64:
									Buffer.from("export default 42;").toString("base64"),
							},
							{
								name: "module.wasm",
								content_base64: Buffer.from(wasm).toString("base64"),
							},
						],
						compatibility_date: "2026-01-01",
						compatibility_flags: ["nodejs_compat"],
						limits: { cpu_ms: 50 },
						bindings: [
							{ type: "plain_text", name: "GREETING", text: "from deployment" },
							{ type: "secret_text", name: "HIDDEN", text: "not-for-disk" },
							{ type: "otlp", name: "TRACES" },
							{
								type: "kv_namespace",
								name: "WORKER_KV",
								namespace_id: "b".repeat(32),
							},
							{
								type: "json",
								name: "OPTIONS",
								json: JSON.parse(
									'{"__proto__":{"enabled":true},"quoted-key":42}'
								),
							},
							...additionalBindings,
						],
						...version,
					})
			);
			const expectAuth = (request: Request) => {
				expect(request.headers.get("authorization")).toBe(
					`Bearer ${authEnv.CLOUDFLARE_API_TOKEN}`
				);
			};
			server.use(
				http.get(`${account}/workers/workers/${worker}`, ({ request }) => {
					expectAuth(request);
					return result({
						name: returnedWorker,
						logpush,
						tags: ["deployed-script-tag"],
						tail_consumers: [{ name: "tail-worker" }],
						observability: {
							enabled: true,
							logs: { invocation_logs: false, head_sampling_rate: 0.5 },
						},
					});
				}),
				http.get(`${script}/deployments`, () =>
					result({ deployments: [{ versions: activeVersions }] })
				),
				http.get(
					`${account}/workers/workers/${worker}/versions/${versionId}`,
					({ request }) => {
						expectAuth(request);
						expect(new URL(request.url).searchParams.get("include")).toBe(
							"modules"
						);
						return fetchVersion();
					}
				),
				http.get(`${script}/routes`, ({ request }) => {
					expect(new URL(request.url).searchParams.get("show_zonename")).toBe(
						"true"
					);
					return result([
						{ pattern: "example.com/*", zone_name: "example.com" },
					]);
				}),
				http.get(`${account}/workers/domains/records`, ({ request }) => {
					const query = new URL(request.url).searchParams;
					expect(query.get("service")).toBe(worker);
					expect(query.has("environment")).toBe(false);
					const page = query.get("page");
					const hosts =
						page === "0"
							? ["worker", "second", "third", "fourth", "fifth"]
							: page === "1"
								? ["sixth"]
								: [];
					return result(
						hosts.map((host) => ({
							hostname: `${host}.example.com`,
							zone_name: "example.com",
							enabled: host !== "sixth",
							previews_enabled: host === "sixth",
						}))
					);
				}),
				http.get(`${script}/subdomain`, () =>
					result({ enabled: false, previews_enabled: false })
				),
				http.get(`${script}/schedules`, () =>
					result({ schedules: [{ cron: "0 * * * *" }] })
				),
				http.get(`${account}/workers/durable_objects/namespaces`, () =>
					result([])
				),
				http.get(`${account}/workflows`, () => result([])),
				http.get(`${account}/triggers/${worker}`, () =>
					result({ script_name: worker, triggers: [] })
				)
			);
			if (
				additionalBindings.some(
					(binding) =>
						binding.type === "durable_object_namespace" &&
						(!binding.script_name || binding.script_name === worker) &&
						binding.environment
				)
			) {
				server.use(
					http.get(service, () =>
						result({
							default_environment: {
								environment: "live",
								script: { migration_tag: migrationTag },
							},
						})
					)
				);
			}
			return fetchVersion;
		}

		it("imports the source and a native configuration, defaulting to the Worker name", async () => {
			mockDownload();
			const result = await runCf(
				["init", "--from-worker", "deployed-worker", "--no-install"],
				authEnv
			);
			expect(result.exitCode).toBe(0);
			expect(readFileSync("deployed-worker/src/worker.js", "utf8")).toBe(
				downloadedSource
			);
			expect(readFileSync("deployed-worker/src/modules/extra.js", "utf8")).toBe(
				"export default 42;"
			);
			expect(readFileSync("deployed-worker/src/module.wasm")).toEqual(
				Buffer.from(wasm)
			);
			const config = readFileSync(
				"deployed-worker/cloudflare.config.ts",
				"utf8"
			);
			for (const expected of [
				'name: "deployed-worker"',
				"src/worker.js",
				"GREETING",
				"from deployment",
				"2026-01-01",
				"example.com/*",
				"worker.example.com",
				"sixth.example.com",
				"0 * * * *",
			]) {
				expect(config).toContain(expected);
			}
			expect(config).not.toContain("not-for-disk");
			expect(config).not.toContain("deployed-script-tag");
			expect(config).toContain('["__proto__"]: {');
			expect(await loadScaffoldWorker("deployed-worker")).toMatchObject({
				name: "deployed-worker",
				entrypoint: "./src/worker.js",
				compatibilityDate: "2026-01-01",
				compatibilityFlags: ["nodejs_compat"],
				workersDev: false,
				previewUrls: false,
				limits: { cpuMs: 50 },
				observability: {
					enabled: true,
					logs: { invocationLogs: false, headSamplingRate: 0.5 },
				},
				tailConsumers: [{ worker: "tail-worker" }],
				env: {
					GREETING: { type: "text", value: "from deployment" },
					HIDDEN: { type: "secret" },
					TRACES: { type: "otlp" },
					WORKER_KV: { type: "kv", id: "b".repeat(32) },
					OPTIONS: {
						type: "json",
						value: { "quoted-key": 42 },
					},
				},
				domains: [
					"worker.example.com",
					"second.example.com",
					"third.example.com",
					"fourth.example.com",
					"fifth.example.com",
					{ hostname: "sixth.example.com", production: false, previews: true },
				],
				triggers: [
					{ type: "fetch", pattern: "example.com/*", zone: "example.com" },
					{ type: "scheduled", schedule: "0 * * * *" },
				],
			});
			expect(existsSync("deployed-worker/src/index.ts")).toBe(false);
			expect(existsSync("deployed-worker/test/index.test.ts")).toBe(false);
			expect(existsSync("deployed-worker/wrangler.jsonc")).toBe(false);
			expect(readJson("deployed-worker/package.json")).toMatchObject({
				name: "deployed-worker",
				scripts: { test: "vp test --passWithNoTests" },
				devDependencies: { cf: `^${VERSION}` },
			});
			expect(runProjectCommand).not.toHaveBeenCalled();
			expect(stdout()).toBe("");
			expect(stderr()).not.toContain("traces (5% sampling)");
		});

		it.each([true, false, undefined])(
			"preserves the Worker-level Logpush setting (%s)",
			async (logpush) => {
				mockDownload({ logpush, version: { logpush: !logpush } });
				await runCf(downloadArgs, authEnv);
				const worker = await loadScaffoldWorker("deployed-worker");
				expect(worker?.logpush).toBe(logpush);
				expect(convertToWranglerConfig({ worker }).logpush).toBe(logpush);
			}
		);

		it.each([
			[{ region: "aws:us-east-1" }, { region: "aws:us-east-1" }],
			[
				{ mode: "targeted", host: "db.example.com:5432" },
				{ host: "db.example.com:5432" },
			],
			[
				{ mode: "targeted", target: [{ hostname: "api.example.com" }] },
				{ hostname: "api.example.com" },
			],
			[
				{ mode: "smart", hint: "aws:us-east-1" },
				{ mode: "smart", hint: "aws:us-east-1" },
			],
			[{ mode: "off" }, { mode: "off" }],
			[undefined, undefined],
			[null, undefined],
		])(
			"preserves placement from the active version (%j)",
			async (placement, expected) => {
				mockDownload({ version: { placement } });
				await runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				);
				expect(
					(await loadScaffoldWorker("deployed-worker"))?.placement
				).toEqual(expected);
			}
		);

		it.each([
			{ mode: "targeted" },
			{
				mode: "targeted",
				target: [{ region: "aws:us-east-1" }, { region: "aws:us-west-2" }],
			},
			{ region: "aws:us-east-1", host: "db.example.com:5432" },
			{ mode: "unknown" },
		])("rejects placement it cannot preserve (%j)", async (placement) => {
			mockDownload({ version: { placement } });
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow("cannot preserve this Worker placement");
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it.each([
			["2024-09-22", ["nodejs_compat"]],
			["2026-01-01", ["nodejs_compat", "no_nodejs_compat_v2"]],
		])(
			"rejects deployed Node.js compatibility v1 (%s, %j)",
			async (date, flags) => {
				mockDownload({
					version: { compatibility_date: date, compatibility_flags: flags },
				});
				await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
					"its deployed settings enable Node.js compatibility v1"
				);
				expect(existsSync("deployed-worker")).toBe(false);
			}
		);

		it.each([
			["2024-09-22", ["nodejs_compat", "nodejs_compat_v2"]],
			["2021-11-02", []],
		])(
			"preserves older supported compatibility settings (%s, %j)",
			async (date, flags) => {
				mockDownload({
					version: { compatibility_date: date, compatibility_flags: flags },
				});
				await runCf(downloadArgs, authEnv);
				const worker = await loadScaffoldWorker("deployed-worker");
				expect(worker?.compatibilityDate).toBe(date);
				expect(worker?.compatibilityFlags ?? []).toEqual(flags);
			}
		);

		it("uses the deployed storage backend instead of a legacy migration tag", async () => {
			mockDownload({
				migrationTag: "legacy-migration-tag",
				additionalBindings: [
					{
						type: "durable_object_namespace",
						name: "COUNTER",
						class_name: "Counter",
						environment: "live",
						namespace_id: "counter-id",
					},
				],
			});
			server.use(
				http.get(
					`${TEST_BASE_URL}/accounts/${authEnv.CLOUDFLARE_ACCOUNT_ID}/workers/durable_objects/namespaces`,
					() =>
						HttpResponse.json(
							createFetchResult([
								{
									id: "counter-id",
									class: "Counter",
									script: "deployed-worker",
									use_sqlite: true,
								},
							])
						)
				)
			);
			await runCf(
				["init", "--from-worker", "deployed-worker", "--no-install"],
				authEnv
			);
			expect(await loadScaffoldWorker("deployed-worker")).toMatchObject({
				env: {
					COUNTER: {
						type: "durable-object",
						worker: "deployed-worker",
						exportName: "Counter",
					},
				},
				exports: { Counter: { type: "durable-object", storage: "sqlite" } },
			});
			expect(
				readFileSync("deployed-worker/cloudflare.config.ts", "utf8")
			).not.toContain("legacy-migration-tag");
		});

		it("recovers unbound Durable Objects and per-entrypoint cache from the deployed version", async () => {
			mockDownload({
				version: {
					cache_options: { enabled: true, cross_version_cache: true },
					exports: {
						Counter: {
							type: "durable-object",
							state: "created",
							storage: "sqlite",
						},
						Uncached: { type: "worker", cache: { enabled: false } },
						PlainRpc: { type: "worker" },
					},
				},
			});
			const listNamespaces = vi.fn(() => HttpResponse.error());
			server.use(
				http.get(
					`${accountUrl}/workers/durable_objects/namespaces`,
					listNamespaces
				)
			);

			await runCf(downloadArgs, authEnv);
			const config = await loadScaffoldWorker("deployed-worker");
			expect(config).toMatchObject({
				cache: { enabled: true, crossVersionCache: true },
				exports: {
					Counter: { type: "durable-object", storage: "sqlite" },
					Uncached: { type: "worker", cache: { enabled: false } },
					PlainRpc: { type: "worker" },
				},
			});
			expect(config?.env).not.toHaveProperty("COUNTER");
			expect(listNamespaces).not.toHaveBeenCalled();
		});

		it("recovers a legacy Durable Object alongside declarative exports", async () => {
			mockDownload({
				additionalBindings: [
					{
						type: "durable_object_namespace",
						name: "LEGACY",
						class_name: "LegacyCounter",
						environment: "live",
						namespace_id: "legacy-id",
					},
				],
				version: {
					exports: { Counter: { type: "durable-object", storage: "sqlite" } },
				},
			});
			server.use(
				http.get(`${accountUrl}/workers/durable_objects/namespaces`, () =>
					HttpResponse.json(
						createFetchResult([
							{
								id: "counter-id",
								class: "Counter",
								script: "deployed-worker",
							},
							{
								id: "newer-id",
								class: "NewerCounter",
								script: "deployed-worker",
								use_sqlite: true,
							},
							{
								id: "legacy-id",
								class: "LegacyCounter",
								script: "deployed-worker",
								use_sqlite: false,
							},
						])
					)
				)
			);

			await runCf(downloadArgs, authEnv);
			const config = await loadScaffoldWorker("deployed-worker");
			expect(config?.exports).toEqual({
				Counter: { type: "durable-object", storage: "sqlite" },
				LegacyCounter: { type: "durable-object", storage: "legacy-kv" },
			});
			expect(config?.env).toMatchObject({
				LEGACY: {
					type: "durable-object",
					worker: "deployed-worker",
					exportName: "LegacyCounter",
				},
			});
		});

		it("recovers unbound legacy Durable Objects across namespace pages", async () => {
			mockDownload();
			server.use(
				http.get(
					`${accountUrl}/workers/durable_objects/namespaces`,
					({ request }) => {
						const page = new URL(request.url).searchParams.get("page");
						const namespaces =
							page === "1"
								? [
										{
											id: "preview-id",
											class: "PreviewOnly",
											script: "deployed-worker",
											use_sqlite: true,
											preview: "stage",
										},
									]
								: [
										{
											id: "legacy-id",
											class: "LegacyCounter",
											script: "deployed-worker",
											use_sqlite: false,
										},
									];
						return HttpResponse.json({
							...createFetchResult(namespaces),
							result_info: { total_pages: 2 },
						});
					}
				)
			);

			await runCf(downloadArgs, authEnv);
			expect((await loadScaffoldWorker("deployed-worker"))?.exports).toEqual({
				LegacyCounter: { type: "durable-object", storage: "legacy-kv" },
			});
		});

		it("recovers an unbound Workflow with settings and leaves a foreign Workflow as a binding", async () => {
			mockDownload({
				additionalBindings: [
					{
						type: "workflow",
						name: "EXTERNAL",
						workflow_name: "external-workflow",
					},
				],
			});
			server.use(
				http.get(`${accountUrl}/workflows`, () =>
					HttpResponse.json(
						createFetchResult([
							{
								name: "repo-jobs",
								script_name: "deployed-worker",
								class_name: "RepoJobs",
								jurisdiction: "eu",
								schedules: [{ cron: "0 2 * * *" }],
							},
							{
								name: "external-workflow",
								script_name: "other-worker",
								class_name: "ExternalWorkflow",
							},
						])
					)
				),
				http.get(`${accountUrl}/workflows/repo-jobs/versions`, () =>
					HttpResponse.json(
						createFetchResult([
							{
								created_on: "2026-11-01T00:00:00Z",
								class_name: "RepoJobs",
								limits: { steps: 10 },
							},
							{
								created_on: "2026-12-01T00:00:00Z",
								class_name: "RepoJobs",
								limits: { steps: 50 },
								concurrency: { limit: 3 },
								default_retention: {
									success_retention: 7,
									error_retention: 14,
								},
							},
						])
					)
				),
				http.get(`${accountUrl}/triggers/deployed-worker`, () =>
					HttpResponse.json(
						createFetchResult({
							triggers: [
								{
									type: "cf.artifacts.repo.pushed",
									filter: { namespace: "builds", repo_name: "cf" },
									targets: [
										{
											type: "workflow",
											script_name: "deployed-worker",
											workflow_name: "repo-jobs",
										},
									],
								},
							],
						})
					)
				)
			);

			await runCf(downloadArgs, authEnv);
			const config = await loadScaffoldWorker("deployed-worker");
			expect(config?.exports).toEqual({
				RepoJobs: {
					type: "workflow",
					name: "repo-jobs",
					jurisdiction: "eu",
					schedules: ["0 2 * * *"],
					limits: { steps: 50 },
					concurrency: { limit: 3 },
					defaultRetention: { successRetention: 7, errorRetention: 14 },
					events: [
						{
							type: "cf.artifacts.repo.pushed",
							filter: { namespace: "builds", repoName: "cf" },
						},
					],
				},
			});
			expect(config?.env).toMatchObject({
				EXTERNAL: {
					type: "workflow",
					name: "external-workflow",
					worker: "other-worker",
					exportName: "ExternalWorkflow",
				},
			});
		});

		it("rejects split deployments rather than choosing a version", async () => {
			const fetchVersion = mockDownload({
				activeVersions: [
					{ version_id: versionId, percentage: 80 },
					{
						version_id: "6bb4b7ba-8115-484e-b13c-08c74174844b",
						percentage: 20,
					},
				],
			});
			await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
				"traffic is split"
			);
			expect(fetchVersion).not.toHaveBeenCalled();
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("rejects container-backed Durable Objects instead of losing the attachment", async () => {
			mockDownload({
				version: {
					exports: {
						Container: {
							type: "durable-object",
							state: "created",
							storage: "sqlite",
							container: "app",
						},
					},
				},
			});
			await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
				"container-backed Durable Objects"
			);
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("does not leave a Wrangler config when a binding cannot be downloaded", async () => {
			mockDownload({
				additionalBindings: [{ type: "inherit", name: "UNSUPPORTED" }],
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow('Cannot download binding "UNSUPPORTED"');
			expect(existsSync("deployed-worker")).toBe(false);
		});

		const rateLimit = {
			name: "LIMITER",
			namespace_id: "123",
			simple: { limit: 100, period: 60 },
		} as const;

		it.each([undefined, "local", "global"])(
			"preserves rate limit scope (%s)",
			async (scope) => {
				mockDownload({
					version: { bindings: [{ ...rateLimit, type: "ratelimit", scope }] },
				});
				await runCf(downloadArgs, authEnv);
				const worker = await loadScaffoldWorker("deployed-worker");
				expect(convertToWranglerConfig({ worker }).ratelimits).toEqual([
					{ ...rateLimit, ...(scope === "global" ? { scope } : {}) },
				]);
			}
		);

		it("does not silently downgrade a rate limit with an unsupported scope", async () => {
			mockDownload({
				version: {
					bindings: [{ ...rateLimit, type: "ratelimit", scope: "unknown" }],
				},
			});
			await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
				'cannot preserve scope "unknown"'
			);
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("does not reinterpret a legacy pipeline reference as a stream ID", async () => {
			mockDownload({
				additionalBindings: [
					{ type: "pipelines", name: "INGEST", pipeline: "legacy-pipeline" },
				],
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow(
				'Cannot download Pipelines binding "INGEST": cloudflare.config.ts requires a stream ID'
			);
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("does not silently download a staging Workers AI binding as production", async () => {
			mockDownload({
				additionalBindings: [{ type: "ai", name: "AI", staging: true }],
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow(
				'Cannot download Workers AI binding "AI": cloudflare.config.ts cannot preserve the staging setting.'
			);
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("maps deployed federated credential settings into native bindings", async () => {
			const type = "federated_credential";
			const providerPath =
				"projects/123/locations/global/workloadIdentityPools/pool/providers/worker";
			const serviceAccount = "worker@project.iam.gserviceaccount.com";
			const scopes = ["https://www.googleapis.com/auth/cloud-platform"];
			const subject = "user@example.com";
			const targetUrl = "https://service.example.com";
			mockDownload({
				additionalBindings: [
					{
						type,
						name: "AWS",
						provider: "aws",
						role_arn: "arn:aws:iam::123456789012:role/example",
						region: "us-east-1",
						audience: "example-audience",
					},
					{
						type,
						name: "GCP",
						provider: "gcp",
						workload_identity_provider: providerPath,
						scopes,
					},
					{
						type,
						name: "GCP_DELEGATED",
						provider: "gcp",
						workload_identity_provider: providerPath,
						service_account: serviceAccount,
						scopes,
						subject,
					},
					{
						type,
						name: "GCP_RUN",
						provider: "gcp",
						workload_identity_provider: providerPath,
						service_account: serviceAccount,
						target_url: targetUrl,
					},
					{
						type,
						name: "ANTHROPIC",
						provider: "anthropic",
						organization_id: "organization",
						federation_rule_id: "fdrl_example",
						service_account_id: "svac_example",
						workspace_id: "wrkspc_example",
					},
					{
						type,
						name: "OPENAI",
						provider: "openai",
						identity_provider_id: "identity-provider",
						service_account_id: "service-account",
					},
				],
			});
			await runCf(
				["init", "--from-worker", "deployed-worker", "--no-install"],
				authEnv
			);
			const gcp = {
				type: "federated-credential",
				provider: "gcp",
				workloadIdentityProvider: providerPath,
			};
			expect(await loadScaffoldWorker("deployed-worker")).toMatchObject({
				env: {
					AWS: {
						type: "federated-credential",
						provider: "aws",
						roleArn: "arn:aws:iam::123456789012:role/example",
						region: "us-east-1",
						audience: "example-audience",
					},
					GCP: { ...gcp, scopes },
					GCP_DELEGATED: { ...gcp, serviceAccount, scopes, subject },
					GCP_RUN: { ...gcp, serviceAccount, targetUrl },
					ANTHROPIC: {
						type: "federated-credential",
						provider: "anthropic",
						organizationId: "organization",
						federationRuleId: "fdrl_example",
						serviceAccountId: "svac_example",
						workspaceId: "wrkspc_example",
					},
					OPENAI: {
						type: "federated-credential",
						provider: "openai",
						identityProviderId: "identity-provider",
						serviceAccountId: "service-account",
					},
				},
			});
		});

		it.each([`--${"Custom-Worker".repeat(6)}-`, "my_worker"])(
			"preserves deployed Worker name %s",
			async (worker) => {
				mockDownload({ worker });
				const result = await runCf(
					["init", `--from-worker=${worker}`, "--no-install"],
					authEnv
				);
				expect(result.exitCode).toBe(0);
				expect(
					readFileSync(`${worker}/cloudflare.config.ts`, "utf8")
				).toContain(`name: "${worker}"`);
				expect(readFileSync(`${worker}/src/worker.js`, "utf8")).toBe(
					downloadedSource
				);
			}
		);

		it("rejects a Worker tag match before reading deployment content", async () => {
			const worker = "a".repeat(32);
			const fetchVersion = mockDownload({
				worker,
				returnedWorker: "different-worker",
			});
			const fetchDeployments = vi.fn(() => HttpResponse.error());
			server.use(
				http.get(
					`${accountUrl}/workers/scripts/${worker}/deployments`,
					fetchDeployments
				)
			);
			await expect(
				runCf(
					["init", "imported-worker", "--from-worker", worker, "--no-install"],
					authEnv
				)
			).rejects.toThrow(`Could not find Worker "${worker}" by name.`);
			expect(fetchDeployments).not.toHaveBeenCalled();
			expect(fetchVersion).not.toHaveBeenCalled();
			expect(existsSync("imported-worker")).toBe(false);
		});

		it.runIf(process.platform === "win32").each(["con", "COM1", "lpt9"])(
			"requires an explicit directory for Worker name %s on Windows",
			async (worker) => {
				await expect(
					runCf(["init", "--from-worker", worker, "--no-install"], authEnv)
				).rejects.toThrow("Pass an explicit directory.");
			}
		);

		it("downloads a Worker with a reserved directory name into an explicit directory", async () => {
			mockDownload({ worker: "con" });
			const result = await runCf(
				["init", "imported-worker", "--from-worker", "con", "--no-install"],
				authEnv
			);
			expect(result.exitCode).toBe(0);
			expect((await loadScaffoldWorker("imported-worker"))?.name).toBe("con");
		});

		it.each(["production", "staging"])(
			"downloads a service reference to %s only if it is the default",
			async (environment) => {
				mockDownload({
					additionalBindings: [
						{
							type: "service",
							name: "API",
							service: "api-worker",
							environment,
						},
					],
				});
				server.use(
					http.get(
						`${TEST_BASE_URL}/accounts/${authEnv.CLOUDFLARE_ACCOUNT_ID}/workers/services/api-worker`,
						() =>
							HttpResponse.json(
								createFetchResult({
									default_environment: { environment: "production" },
								})
							)
					)
				);
				const result = runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				);
				if (environment === "staging") {
					await expect(result).rejects.toThrow(
						'Cannot download a reference to environment "staging" of Worker "api-worker"'
					);
					expect(existsSync("deployed-worker")).toBe(false);
				} else {
					await result;
					expect(await loadScaffoldWorker("deployed-worker")).toMatchObject({
						env: { API: { type: "worker", worker: "api-worker" } },
					});
				}
			}
		);

		it("preserves service binding props in the generated config and deploy input", async () => {
			const props = { access: { permissions: ["read"], enabled: false } };
			mockDownload({
				additionalBindings: [
					{
						type: "service",
						name: "API",
						service: "api-worker",
						entrypoint: "Documents",
						props,
					},
				],
			});
			await runCf(downloadArgs, authEnv);
			const worker = await loadScaffoldWorker("deployed-worker");
			expect(worker?.env?.API).toEqual({
				type: "worker",
				worker: "api-worker",
				exportName: "Documents",
				props,
			});
			expect(convertToWranglerConfig({ worker }).services).toEqual([
				expect.objectContaining({
					binding: "API",
					service: "api-worker",
					entrypoint: "Documents",
					props,
				}),
			]);
		});

		it("rejects service binding props it cannot preserve before writing files", async () => {
			mockDownload({
				version: {
					bindings: [
						{ type: "service", name: "API", service: "api-worker", props: [] },
					],
				},
			});
			await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
				'Cannot download service binding "API": its props must be an object.'
			);
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("uses a different destination and honors the install options", async () => {
			mockDownload();
			await seed({ "local project/.git/HEAD": "ref: refs/heads/main\n" });
			const result = await runCf(
				[
					"init",
					"local project",
					"--from-worker",
					"deployed-worker",
					"--package-manager",
					"pnpm",
				],
				authEnv
			);
			expect(result.exitCode).toBe(0);
			expect(readFileSync("local project/.git/HEAD", "utf8")).toBe(
				"ref: refs/heads/main\n"
			);
			expect(
				readFileSync("local project/cloudflare.config.ts", "utf8")
			).toContain('name: "deployed-worker"');
			expect(existsSync("local project/pnpm-workspace.yaml")).toBe(true);
			expect(runProjectCommand).toHaveBeenCalledExactlyOnceWith(
				"pnpm install",
				resolve("local project")
			);
		});

		it("uses the selected dotenv mode for API requests and restores it before installing", async () => {
			mockDownload();
			await seed({
				".env.staging": `CLOUDFLARE_API_TOKEN=${authEnv.CLOUDFLARE_API_TOKEN}\nCLOUDFLARE_ACCOUNT_ID=${authEnv.CLOUDFLARE_ACCOUNT_ID}\n`,
			});
			vi.mocked(runProjectCommand).mockImplementationOnce(async () => {
				expect(process.env.CLOUDFLARE_API_TOKEN).toBeUndefined();
				expect(process.env.CLOUDFLARE_ACCOUNT_ID).toBeUndefined();
				return { exitCode: 0 };
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--mode", "staging"],
					{
						CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
						CLOUDFLARE_API_TOKEN: undefined,
						CLOUDFLARE_ACCOUNT_ID: undefined,
					}
				)
			).resolves.toEqual({ exitCode: 0 });
			expect(runProjectCommand).toHaveBeenCalledTimes(1);
		});

		it("does not populate the destination when the content request fails", async () => {
			mockDownload({
				versionError: HttpResponse.json(
					createFetchResult(null, false, [
						{ code: 10000, message: "Cannot download Worker" },
					]),
					{ status: 403 }
				),
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow("Cannot download Worker");
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("rejects unsafe module names before writing files", async () => {
			mockDownload({
				version: {
					modules: [{ name: "modules/../invalid.js", content_base64: "" }],
				},
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow("unsafe module path");
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it("rejects service-worker-format scripts before writing files", async () => {
			mockDownload({
				version: { main_script_base64: "" },
			});
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow("not service-worker-format Workers");
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it.each([
			{ name: "worker.py" },
			{ name: "worker", content_type: "text/x-python" },
		])(
			"rejects a Python entrypoint before writing files (%j)",
			async (module) => {
				mockDownload({
					version: {
						main_module: `./${module.name}`,
						modules: [{ ...module, content_base64: "" }],
						compatibility_flags: ["python_workers"],
					},
				});
				await expect(runCf(downloadArgs, authEnv)).rejects.toThrow(
					"does not support Python Workers"
				);
				expect(existsSync("deployed-worker")).toBe(false);
			}
		);

		it("rejects a custom domain disabled for both production and previews", async () => {
			mockDownload();
			server.use(
				http.get(
					`${TEST_BASE_URL}/accounts/${authEnv.CLOUDFLARE_ACCOUNT_ID}/workers/domains/records`,
					({ request }) =>
						HttpResponse.json(
							createFetchResult(
								new URL(request.url).searchParams.get("page") === "0"
									? [
											{
												hostname: "disabled.example.com",
												enabled: false,
												previews_enabled: false,
											},
										]
									: []
							)
						)
				)
			);
			await expect(
				runCf(
					["init", "--from-worker", "deployed-worker", "--no-install"],
					authEnv
				)
			).rejects.toThrow('Cannot download custom domain "disabled.example.com"');
			expect(existsSync("deployed-worker")).toBe(false);
		});

		it.each([
			{ assets: { config: {} } },
			{ bindings: [{ type: "assets", name: "ASSETS" }] },
		])(
			"rejects Workers with static assets before writing files (%j)",
			async (version) => {
				mockDownload({ version });
				await expect(
					runCf(
						["init", "--from-worker", "deployed-worker", "--no-install"],
						authEnv
					)
				).rejects.toThrow("does not support Workers with static assets");
				expect(existsSync("deployed-worker")).toBe(false);
			}
		);

		it("does not overwrite a non-empty target", async () => {
			await seed({ "existing/src/index.js": "keep this" });
			await expect(
				runCf(["init", "existing", "--from-worker", "deployed-worker"])
			).rejects.toThrow("because it is not empty");
			expect(getAuthToken).not.toHaveBeenCalled();
			expect(runProjectCommand).not.toHaveBeenCalled();
			expect(readFileSync("existing/src/index.js", "utf8")).toBe("keep this");
		});

		it.each([
			["--from-worker"],
			["--from-worker=../other"],
			[`--from-worker=${"a".repeat(256)}`],
			["--from-worker=first", "--from-worker=second"],
		])("rejects invalid arguments %j", async (...args) => {
			await expect(runCf(["init", ...args])).rejects.toThrow("from-worker");
			expect(runProjectCommand).not.toHaveBeenCalled();
		});

		it("rejects the previous flag name", async () => {
			await expect(
				runCf(["init", "--download=deployed-worker", "--no-install"])
			).rejects.toThrow(/Unknown argument: download/i);
			expect(getAuthToken).not.toHaveBeenCalled();
		});
	});

	describe("new projects", () => {
		it("ignores the .vitest directory that Vitest reporters write to", async () => {
			const result = await runCf(["init", "my-app", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(readFileSync("my-app/.gitignore", "utf8").split("\n")).toContain(
				".vitest/"
			);
		});

		it("creates a hello-world Worker in a new directory", async () => {
			const result = await runCf(["init", "my-app", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(readdirSync("my-app").sort()).toEqual(TEMPLATE_FILES);
			expect(readdirSync("my-app/src")).toEqual(["index.ts"]);
			expect(readJson("my-app/package.json")).toEqual({
				name: "my-app",
				private: true,
				type: "module",
				engines: { node: "^22.19.0 || ^24.11.0 || >=26.0.0" },
				scripts: {
					dev: "cf dev",
					build: "cf build",
					deploy: "cf deploy",
					check: "cf workers types && vp check",
					format: "vp fmt",
					test: "vp test",
					typecheck: "cf workers types && vp check --no-fmt --no-lint",
				},
				devDependencies: {
					...WORKER_TEMPLATE_DEV_DEPENDENCIES,
					cf: `^${VERSION}`,
				},
				overrides: {
					vite: WORKER_TEMPLATE_DEV_DEPENDENCIES.vite,
					vitest: WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest,
				},
			});
			const config = readFileSync("my-app/cloudflare.config.ts", "utf8");
			expect(config).toContain(
				'import { bindings, defineConfig } from "cf/config";'
			);
			expect(config).toContain('name: "my-app"');
			expect(config).toContain(`compatibilityDate: "${DEFAULT_COMPAT_DATE}"`);
			expect(config).toContain('WORLD: bindings.text("World")');
			const entrypoint = readFileSync("my-app/src/index.ts", "utf8");
			expect(entrypoint).toContain("fetch(): Response");
			expect(entrypoint).toContain(
				"return new Response(`Hello ${env.WORLD}!`);"
			);
			expect(readFileSync("my-app/vite.config.ts", "utf8")).toContain(
				"plugins: [cloudflare()]"
			);
			expect(readFileSync("my-app/.gitignore", "utf8")).toContain(
				".cloudflare/"
			);
			expect(readJson("my-app/tsconfig.json").include).toEqual([
				"src",
				"test",
				"cloudflare.config.ts",
				".cloudflare/types",
			]);
			expect(runProjectCommand).not.toHaveBeenCalled();
			expect(generateWorkerTypes).not.toHaveBeenCalled();
			expect(select).not.toHaveBeenCalled();
			expect(stdout()).toBe("");
			expect(stderr()).toContain(
				`Creating a new Worker in ${resolve("my-app")}`
			);
			expect(stderr()).toContain("traces (5% sampling)");
			expect(stderr()).toContain("Usage may incur charges.");
			// The steps sit below the closed guide, so each copies on its own.
			expect(stderr()).toContain("└  Next steps\n\n   cd my-app\n");
			expect(stderr()).toMatch(/npm install\s+Install dependencies/);
			expect(stderr()).toMatch(/cf dev\s+Start a local development server/);
			expect(stderr()).toMatch(/cf deploy\s+Deploy to Cloudflare/);
			expect(stderr()).toMatch(/cf dev .*\n +npm run check .*\n +cf deploy /);
			expect(stderr()).not.toContain("npm run dev");
		});

		it.each(["npm", "pnpm", "yarn", "bun"])(
			"aligns plugin dependencies with Vite+ for %s",
			async (packageManager) => {
				await runCf([
					"init",
					"my-app",
					"--no-install",
					"--package-manager",
					packageManager,
				]);
				expect(stderr()).toContain(`${packageManager} run check`);
				const pkg = readJson("my-app/package.json");
				const versions = {
					vite: WORKER_TEMPLATE_DEV_DEPENDENCIES.vite,
					vitest: WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest,
				};
				if (packageManager === "pnpm") {
					const workspace = readFileSync("my-app/pnpm-workspace.yaml", "utf8");
					for (const [name, version] of Object.entries(versions)) {
						expect(workspace).toContain(`${name}: ${JSON.stringify(version)}`);
					}
				} else {
					expect(
						pkg[packageManager === "yarn" ? "resolutions" : "overrides"]
					).toEqual(versions);
				}
				if (packageManager === "yarn") {
					expect(readFileSync("my-app/.yarnrc.yml", "utf8")).toBe(
						"nodeLinker: node-modules\n"
					);
				} else {
					expect(existsSync("my-app/.yarnrc.yml")).toBe(false);
				}
				expect(readFileSync("my-app/vitest.config.ts", "utf8")).toContain(
					"cloudflareTest({ config: true })"
				);
				expect(readFileSync("my-app/vite.config.ts", "utf8")).toContain(
					"typeAware: true, typeCheck: true"
				);
				const starterTest = readFileSync("my-app/test/index.test.ts", "utf8");
				expect(starterTest).toContain(
					'import { exports } from "cloudflare:workers";'
				);
				expect(starterTest).toContain("exports.default.fetch(");
			}
		);

		it("applies the Workers lint preset in the project root", async () => {
			await runCf(["init", "my-app", "--no-install"]);

			expect(readJson("my-app/package.json").devDependencies).toHaveProperty(
				"@cloudflare/oxlint-config",
				"0.3.0"
			);
			const vite = readFileSync("my-app/vite.config.ts", "utf8");
			expect(vite).toContain(
				'import workersLint from "@cloudflare/oxlint-config/vite-plus";'
			);
			expect(vite).toContain("extends: [workersLint]");
			expect(vite).toContain("env: workersLint.env");
			expect(vite).toContain("ignorePatterns: workersLint.ignorePatterns");
			expect(vite).toMatch(
				/files: \["cloudflare\.config\.ts"\],\s+rules: \{ "import\/no-namespace": "off" \}/
			);
			expect(vite).toMatch(
				/files: \["src\/\*\*"\],\s+rules: \{\s+"no-console": \["error", \{ allow: \["log", "warn", "error"\]/
			);
		});

		it("uses the stable Vite plugin range without Wrangler", async () => {
			await runCf(["init", "my-app", "--no-install"]);

			const packageJson = readJson("my-app/package.json");
			expect(packageJson.devDependencies).not.toHaveProperty("wrangler");
			expect(WORKER_TEMPLATE_DEV_DEPENDENCIES["@cloudflare/vite-plugin"]).toBe(
				"^2.0.0"
			);
		});

		it("requires a directory when it cannot ask for one", async () => {
			mkdirSync("hello");
			process.chdir("hello");

			await expect(runCf(["init", "--no-install"])).rejects.toThrow(
				/Pass the directory to initialize.*cf init \./
			);
			expect(readdirSync(".")).toEqual([]);
		});

		it("asks which directory to initialize, defaulting to the current one", async () => {
			mkdirSync("hello");
			process.chdir("hello");
			vi.mocked(isNonInteractiveOrCI).mockReturnValue(false);
			vi.mocked(prompt).mockResolvedValueOnce(".");

			const result = await runCf(["init", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(prompt).toHaveBeenCalledExactlyOnceWith(
				"Which directory do you want to initialize?",
				expect.objectContaining({
					defaultValue: ".",
					placeholder: ". (the current directory)",
				})
			);
			expect(readdirSync(".").sort()).toEqual(TEMPLATE_FILES);
			expect(readJson("package.json").name).toBe("hello");
			expect(stderr()).toContain(`Creating a new Worker in ${process.cwd()}`);
			expect(stderr()).not.toContain("cd ");
		});

		it("initializes the directory named at the prompt", async () => {
			vi.mocked(isNonInteractiveOrCI).mockReturnValue(false);
			vi.mocked(prompt).mockResolvedValueOnce(" prompted-app ");

			const result = await runCf(["init", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(readdirSync("prompted-app").sort()).toEqual(TEMPLATE_FILES);
			expect(stderr()).toContain("cd prompted-app");
		});

		it("does not ask for a directory that was passed", async () => {
			vi.mocked(isNonInteractiveOrCI).mockReturnValue(false);

			const result = await runCf(["init", "my-app", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(prompt).not.toHaveBeenCalled();
		});

		it("suggests npx cf when cf was launched with a one-shot runner", async () => {
			vi.mocked(isEphemeralExecRun).mockReturnValue(true);

			await runCf(["init", "my-app", "--no-install"]);

			expect(stderr()).toMatch(/npx cf dev\s+Start a local development server/);
			expect(stderr()).toMatch(/npx cf deploy\s+Deploy to Cloudflare/);
		});

		it("derives a valid Worker name from the directory", async () => {
			const result = await runCf(["init", "My Cool_App", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(readJson("My Cool_App/package.json").name).toBe("my-cool-app");
			expect(stderr()).toContain('cd "My Cool_App"');
		});

		it("initializes a directory that only contains .git", async () => {
			await seed({ "repo/.git/HEAD": "ref: refs/heads/main\n" });

			const result = await runCf(["init", "repo", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(readdirSync("repo").sort()).toEqual(
				[".git", ...TEMPLATE_FILES].sort()
			);
			expect(readFileSync("repo/.git/HEAD", "utf8")).toBe(
				"ref: refs/heads/main\n"
			);
			expect(configureProject).not.toHaveBeenCalled();
		});

		it("errors when the target is a file", async () => {
			await seed({ "notes.txt": "hello" });

			await expect(
				runCf(["init", "notes.txt", "--no-install"])
			).rejects.toThrow(
				"Cannot initialize notes.txt because it is not a directory."
			);
		});

		it("generates a config that @cloudflare/config loads", async () => {
			await runCf(["init", "my-app", "--no-install"]);
			expect(await loadScaffoldWorker("my-app")).toMatchObject({
				name: "my-app",
				compatibilityDate: DEFAULT_COMPAT_DATE,
				entrypoint: resolve("my-app/src/index.ts"),
				observability: {
					enabled: true,
					logs: { enabled: true },
					traces: { enabled: true, headSamplingRate: 0.05 },
					issues: { enabled: true },
				},
				env: { WORLD: { type: "text", value: "World" } },
			});
		});
	});

	describe("dependency installation", () => {
		it("installs with the package manager that launched cf", async () => {
			vi.mocked(runProjectCommand).mockImplementationOnce(async () => {
				expect(readFileSync("my-app/pnpm-workspace.yaml", "utf8")).toBe(
					'packages:\n  - "."\n\n' +
						"# Share Vite+'s core and Vitest with plugins to avoid duplicate runtimes.\n" +
						"overrides:\n" +
						`  vite: ${JSON.stringify(WORKER_TEMPLATE_DEV_DEPENDENCIES.vite)}\n` +
						`  vitest: ${JSON.stringify(WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest)}\n\n` +
						"# Approve build scripts needed by the generated Worker's dependencies.\n" +
						"allowBuilds:\n  esbuild: true\n  workerd: true\n"
				);
				return { exitCode: 0 };
			});
			const result = await runCf(["init", "my-app"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(result.exitCode).toBe(0);
			expect(runProjectCommand).toHaveBeenCalledExactlyOnceWith(
				"pnpm install",
				resolve("my-app")
			);
			expect(stderr()).toMatch(/cf dev\s+Start a local development server/);
			expect(stderr()).toContain("pnpm run check");
			expect(stderr()).not.toContain("Install dependencies");
		});

		it("writes pnpm build approvals when installation is skipped", async () => {
			const result = await runCf([
				"init",
				"my-app",
				"--package-manager",
				"pnpm",
				"--no-install",
			]);

			expect(result.exitCode).toBe(0);
			expect(readdirSync("my-app").sort()).toEqual(
				[...TEMPLATE_FILES, "pnpm-workspace.yaml"].sort()
			);
			expect(readFileSync("my-app/pnpm-workspace.yaml", "utf8")).toContain(
				"  workerd: true"
			);
			expect(runProjectCommand).not.toHaveBeenCalled();
		});

		it("shows the target directory when prompting for the package manager", async () => {
			let outputBeforePrompt = "";
			vi.mocked(select).mockImplementationOnce(async () => {
				outputBeforePrompt = stderr();
				return "yarn";
			});

			const result = await runCf(["init", "my-app"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(result.exitCode).toBe(0);
			expect(outputBeforePrompt).toContain(
				`Creating a new Worker in ${resolve("my-app")}`
			);
			expect(select).toHaveBeenCalledExactlyOnceWith(
				"Which package manager do you want to use?",
				{
					choices: [
						{ title: "npm", value: "npm" },
						{ title: "pnpm", value: "pnpm" },
						{ title: "yarn", value: "yarn" },
						{ title: "bun", value: "bun" },
					],
					defaultOption: 1,
					onNonInteractive: expect.any(Function),
				}
			);
			expect(runProjectCommand).toHaveBeenCalledExactlyOnceWith(
				"yarn install",
				resolve("my-app")
			);
		});

		it("uses --package-manager without prompting", async () => {
			const result = await runCf(
				["init", "my-app", "--package-manager", "bun"],
				{ npm_config_user_agent: PNPM_USER_AGENT }
			);

			expect(result.exitCode).toBe(0);
			expect(select).not.toHaveBeenCalled();
			expect(runProjectCommand).toHaveBeenCalledExactlyOnceWith(
				"bun install",
				resolve("my-app")
			);
			expect(existsSync("my-app/pnpm-workspace.yaml")).toBe(false);
		});

		it("rejects unknown package managers", async () => {
			await expect(
				runCf(["init", "my-app", "--package-manager", "deno"])
			).rejects.toThrow(/Invalid values/);
			expect(existsSync("my-app")).toBe(false);
		});

		it("keeps the files and reports a failed install", async () => {
			vi.mocked(runProjectCommand).mockResolvedValueOnce({ exitCode: 7 });

			const result = await runCf(["init", "my-app"]);

			expect(result.exitCode).toBe(7);
			expect(readdirSync("my-app").sort()).toEqual(TEMPLATE_FILES);
			expect(stderr()).toContain("Dependency installation failed");
			expect(stderr()).toContain("npm install");
			expect(generateWorkerTypes).not.toHaveBeenCalled();
		});
	});

	describe("type generation", () => {
		it("generates types after installing dependencies", async () => {
			const result = await runCf(["init", "my-app"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(result.exitCode).toBe(0);
			expect(generateWorkerTypes).toHaveBeenCalledExactlyOnceWith({
				configPath: resolve("my-app/cloudflare.config.ts"),
				mode: undefined,
				includeRuntime: true,
			});
			expect(
				vi.mocked(runProjectCommand).mock.invocationCallOrder[0]
			).toBeLessThan(
				vi.mocked(generateWorkerTypes).mock.invocationCallOrder[0] ?? 0
			);
			expect(stderr()).toContain(
				`Generated types in ${join("my-app", TYPES_OUTPUT_PATH)}`
			);
		});

		it("evaluates the config with --mode", async () => {
			const result = await runCf(["init", "my-app", "--mode", "staging"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(result.exitCode).toBe(0);
			expect(generateWorkerTypes).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({ mode: "staging" })
			);
		});

		it("warns and continues when type generation fails", async () => {
			vi.mocked(generateWorkerTypes).mockRejectedValueOnce(
				new Error("workerd exited")
			);

			const result = await runCf(["init", "my-app"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(result.exitCode).toBe(0);
			expect(stderr()).toContain("Could not generate types: workerd exited");
			expect(stderr()).toContain("cf workers types");
			expect(stderr()).toMatch(/cf dev\s+Start a local development server/);
		});

		it("suggests npx cf when retrying after a one-shot runner", async () => {
			vi.mocked(isEphemeralExecRun).mockReturnValue(true);
			vi.mocked(generateWorkerTypes).mockRejectedValueOnce(
				new Error("workerd exited")
			);

			await runCf(["init", "my-app"], {
				npm_config_user_agent: PNPM_USER_AGENT,
			});

			expect(stderr()).toContain("npx cf workers types");
		});
	});

	describe("existing projects", () => {
		const setUpProject = (projectPath: string) => ({
			details: { configured: false, projectPath } as AutoConfigDetails,
			configuration: { scripts: {}, outputDir: "." },
		});

		it("sets up a detected project as cf dev and cf build do", async () => {
			await seed({ "site/index.html": "<h1>Hello</h1>" });
			vi.mocked(prepareProject).mockImplementationOnce(async (cwd) =>
				setUpProject(cwd)
			);

			const result = await runCf(["init", "site"]);

			expect(result.exitCode).toBe(0);
			expect(prepareProject).toHaveBeenCalledExactlyOnceWith(resolve("site"));
			expect(existsSync("site/vite.config.ts")).toBe(false);
			expect(runProjectCommand).not.toHaveBeenCalled();
			expect(generateWorkerTypes).not.toHaveBeenCalled();
			expect(select).not.toHaveBeenCalled();
			expect(stderr()).toContain(
				`Setting up the existing project in ${resolve("site")}`
			);
			expect(stderr()).toContain("Set up site for Cloudflare");
			expect(stderr()).not.toContain("traces (5% sampling)");
			expect(stderr()).toContain("cd site");
			expect(stderr()).not.toContain("run check");
			expect(stderr()).toMatch(/cf dev\s+Start a local development server/);
		});

		it("offers to migrate a Wrangler config first, and stops when there's nobody to ask", async () => {
			await seed({
				"worker/wrangler.jsonc": JSON.stringify({
					name: "worker",
					main: "src/index.ts",
				}),
				"worker/src/index.ts": "export default {};",
			});

			const startingCwd = process.cwd();

			await expect(runCf(["init", "worker"])).rejects.toThrow(
				"cf can't run this project until its Wrangler config is migrated. Run this command again and accept the migration, or run cf migrate first."
			);
			expect(process.cwd()).toBe(startingCwd);
			expect(readdirSync("worker").sort()).toEqual(["src", "wrangler.jsonc"]);
			expect(stderr()).not.toContain("Next steps");
		});

		it("recognizes an existing Vite-plugin project before dependencies are installed", async () => {
			await seed({
				"configured/cloudflare.config.ts": "export default {};",
				"configured/package.json": JSON.stringify({
					name: "configured",
					devDependencies: { "@cloudflare/vite-plugin": "beta" },
				}),
			});
			const result = await runCf(["init", "configured"]);
			expect(result.exitCode).toBe(0);
			expect(stderr()).not.toContain("Set up configured for Cloudflare");
			expect(runProjectCommand).not.toHaveBeenCalled();
		});

		it("leaves an already configured project unchanged", async () => {
			const config =
				"export default { worker: { observability: { enabled: false } } };";
			await seed({
				"configured/cloudflare.config.ts": config,
				"configured/package.json": JSON.stringify({ name: "configured" }),
			});

			const result = await runCf(["init", "configured"]);

			expect(result.exitCode).toBe(0);
			expect(readdirSync("configured").sort()).toEqual([
				"cloudflare.config.ts",
				"package.json",
			]);
			expect(stderr()).not.toContain("Set up configured for Cloudflare");
			expect(readFileSync("configured/cloudflare.config.ts", "utf8")).toBe(
				config
			);
			expect(stderr()).not.toContain("traces (5% sampling)");
			expect(stderr()).toContain("cd configured");
			expect(stderr()).toMatch(/cf dev\s+Start a local development server/);
		});

		it("errors without writing when nothing can be detected", async () => {
			await seed({ "misc/.DS_Store": "" });

			await expect(runCf(["init", "misc"])).rejects.toThrow(
				"cf could not detect a project to set up in misc"
			);
			expect(readdirSync("misc")).toEqual([".DS_Store"]);
			expect(stderr()).not.toContain("Next steps");
		});

		it("warns that new-project install flags do not apply", async () => {
			await seed({ "site/index.html": "<h1>Hello</h1>" });
			vi.mocked(prepareProject).mockImplementationOnce(async (cwd) =>
				setUpProject(cwd)
			);

			const result = await runCf(["init", "site", "--no-install"]);

			expect(result.exitCode).toBe(0);
			expect(stderr()).toContain("only apply when creating a new project");
			expect(prepareProject).toHaveBeenCalledOnce();
		});
	});
});

async function loadScaffoldWorker(project: string) {
	const publicEntry = resolveCloudflareConfigPublicEntry();
	await seed({
		[`${project}/node_modules/cf/package.json`]: JSON.stringify({
			name: "cf",
			type: "module",
			exports: { "./config": "./config.mjs" },
		}),
		[`${project}/node_modules/cf/config.mjs`]: `export * from ${JSON.stringify(pathToFileURL(publicEntry).href)};\n`,
	});
	const { config } = await loadAndParseConfig(
		resolve(project, "cloudflare.config.ts"),
		{
			isPreview: false,
			mode: undefined,
		}
	);
	return config.worker;
}

function resolveCloudflareConfigPublicEntry(): string {
	const packageRoot = resolve(
		__dirname,
		"../../../node_modules/@cloudflare/config"
	);
	const packageJson = JSON.parse(
		readFileSync(join(packageRoot, "package.json"), "utf8")
	) as { exports: { "./public": { import: string } } };
	return join(packageRoot, packageJson.exports["./public"].import);
}
