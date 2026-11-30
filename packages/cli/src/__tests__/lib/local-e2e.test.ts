import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { Miniflare, resolveDevRegistryPath } from "miniflare";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { runCf } from "../helpers/run-cf.js";

describe("cf --local end to end", () => {
	runInTempDir();

	let out: ReturnType<typeof vi.spyOn>;
	let log: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		out = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
		log = vi.spyOn(console, "log").mockImplementation(() => {});
	});

	afterEach(() => {
		out.mockRestore();
		log.mockRestore();
	});

	it("writes and reads persisted KV data through a real local runtime", async () => {
		const env = { CLOUDFLARE_API_TOKEN: undefined };
		const local = ["--local", "--persist-to", "state"];

		await runCf(
			[
				"kv",
				"keys",
				"put",
				"greeting",
				"--namespace-id",
				"e2e-namespace",
				"--body",
				"hello",
				...local,
			],
			env
		);

		log.mockClear();
		await runCf(
			["kv", "keys", "list", "--namespace-id", "e2e-namespace", ...local],
			env
		);

		const listed = JSON.parse(String(log.mock.calls[0]?.[0])) as unknown;
		const items =
			Array.isArray(listed) || listed === null || typeof listed !== "object"
				? listed
				: "data" in listed
					? listed.data
					: undefined;
		expect(items).toEqual([{ name: "greeting" }]);

		out.mockClear();
		await runCf(
			[
				"kv",
				"keys",
				"get",
				"greeting",
				"--namespace-id",
				"e2e-namespace",
				"--text",
				...local,
			],
			env
		);

		expect(
			out.mock.calls.map((call: unknown[]) => String(call[0])).join("")
		).toBe("hello");
	}, 60_000);

	it.each([false, true])(
		"shares KV with a live Miniflare storage owner (canonical override: %s)",
		async (override) => {
			vi.stubEnv(
				"CLOUDFLARE_DEV_REGISTRY_PATH",
				override ? "shared registry" : undefined
			);
			vi.stubEnv("CLOUDFLARE_REGISTRY_PATH", "legacy cf registry");
			vi.stubEnv("WRANGLER_REGISTRY_PATH", "legacy wrangler registry");
			vi.stubEnv("MINIFLARE_REGISTRY_PATH", "legacy miniflare registry");
			const peer = new Miniflare({
				cf: false,
				resourcePersistencePath: resolve("state", "v3"),
				isolatedResourcePersistencePath: resolve("peer-isolated"),
				unsafeEnableSharedStorage: true,
				workers: [
					{
						config: {
							name: "registry-peer",
							compatibilityDate: "2026-08-15",
							manifest: {
								mainModule: "index.mjs",
								modules: {
									"index.mjs": {
										type: "esm",
										contents: `export default {
									async fetch(request, env) {
										if (request.method === "PUT") {
											await env.KV.put("greeting", await request.text());
											return new Response(null, { status: 204 });
										}
										return new Response(await env.KV.get("greeting"));
									}
								};`,
									},
								},
							},
							env: { KV: { type: "kv", id: "e2e-namespace" } },
						},
					},
				],
			});
			try {
				await peer.dispatchFetch("http://localhost/", {
					method: "PUT",
					body: "from peer",
				});

				const local = ["--local", "--persist-to", "state"];
				await runCf(
					[
						"kv",
						"keys",
						"get",
						"greeting",
						"--namespace-id",
						"e2e-namespace",
						"--text",
						...local,
					],
					{ CLOUDFLARE_API_TOKEN: undefined }
				);
				expect(
					out.mock.calls.map((call: unknown[]) => String(call[0])).join("")
				).toBe("from peer");

				await runCf(
					[
						"kv",
						"keys",
						"put",
						"greeting",
						"--namespace-id",
						"e2e-namespace",
						"--body",
						"from cf",
						...local,
					],
					{ CLOUDFLARE_API_TOKEN: undefined }
				);
				expect(
					await (await peer.dispatchFetch("http://localhost/")).text()
				).toBe("from cf");
			} finally {
				await peer.dispose();
			}
		},
		60_000
	);

	it("applies and lists persisted D1 migrations without credentials", async () => {
		const databaseId = "38a2e1b9-3a45-4f6e-9d0c-8b7a6c5d4e3f";
		mkdirSync("migrations");
		writeFileSync(
			"migrations/0001_users.sql",
			"CREATE TABLE users (id INTEGER PRIMARY KEY);"
		);
		const env = { CLOUDFLARE_API_TOKEN: undefined };
		const local = ["--local", "--persist-to", "state"];

		const applied = await runCf(
			["d1", "migrations", "apply", databaseId, ...local],
			env
		);
		expect(applied.exitCode).toBe(0);

		log.mockClear();
		const listed = await runCf(
			["d1", "migrations", "list", databaseId, ...local],
			env
		);

		expect(listed.exitCode).toBe(0);
		expect(
			JSON.parse(
				log.mock.calls.map((call: unknown[]) => String(call[0])).join("\n")
			)
		).toEqual([]);
	}, 60_000);

	it("explains how to retry commands without a local implementation", async () => {
		await expect(
			runCf(["zones", "list", "--local", "--persist-to", "state"], {
				CLOUDFLARE_API_TOKEN: undefined,
			})
		).rejects.toThrow(
			/no local equivalent.*re-run without --local.*GET \/zones/i
		);
	}, 60_000);

	it("rejects a persistence path that is not a directory", async () => {
		mkdirSync("state", { recursive: true });
		writeFileSync("state/v3", "not a directory");

		await expect(
			runCf(
				[
					"kv",
					"keys",
					"list",
					"--namespace-id",
					"e2e-namespace",
					"--local",
					"--persist-to",
					"state",
				],
				{ CLOUDFLARE_API_TOKEN: undefined }
			)
		).rejects.toThrow(/local persistence path must be a directory/i);
	}, 60_000);

	it("defaults to the project state directory next to cloudflare.config.ts", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");
		const env = { CLOUDFLARE_API_TOKEN: undefined };

		await runCf(
			[
				"kv",
				"keys",
				"put",
				"greeting",
				"--namespace-id",
				"e2e-namespace",
				"--body",
				"hello",
				"--local",
			],
			env
		);

		out.mockClear();
		await runCf(
			[
				"kv",
				"keys",
				"get",
				"greeting",
				"--namespace-id",
				"e2e-namespace",
				"--text",
				"--local",
				"--persist-to",
				".cloudflare/state",
			],
			env
		);

		expect(
			out.mock.calls.map((call: unknown[]) => String(call[0])).join("")
		).toBe("hello");
	}, 60_000);

	it("lets --persist-to override the project state directory", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");

		await runCf(
			[
				"kv",
				"keys",
				"put",
				"greeting",
				"--namespace-id",
				"e2e-namespace",
				"--body",
				"hello",
				"--local",
				"--persist-to",
				"state",
			],
			{ CLOUDFLARE_API_TOKEN: undefined }
		);

		expect(existsSync("state/v3")).toBe(true);
		expect(existsSync(".cloudflare/state")).toBe(false);
	}, 60_000);

	it("requires --persist-to outside a project", async () => {
		await expect(
			runCf(
				["kv", "keys", "list", "--namespace-id", "e2e-namespace", "--local"],
				{ CLOUDFLARE_API_TOKEN: undefined }
			)
		).rejects.toThrow(/no cloudflare\.config\.ts found.*--persist-to/i);
	}, 60_000);

	it("discovers and manages workflows running in an unscoped dev peer (Issue #838)", async () => {
		const registryPath = resolve("dev-registry");
		vi.stubEnv("CLOUDFLARE_DEV_REGISTRY_PATH", registryPath);
		writeFileSync(
			"cloudflare.config.ts",
			`export default {
				worker: {
					name: "my-workflow-worker",
					exports: { MyWorkflow: { name: "my-workflow" } }
				}
			};`
		);

		const workflowWorkerSource = `
import { WorkflowEntrypoint } from "cloudflare:workers";
export class MyWorkflow extends WorkflowEntrypoint {
	async run(_event, step) {
		await step.waitForEvent("wait", { type: "my-event", timeout: "1 hour" });
	}
}
export default { fetch() { return new Response(null); } };
`;

		const peer = new Miniflare({
			unsafeLocalExplorer: true,
			unsafeDevRegistryPath: registryPath,
			resourcePersistencePath: resolve(".cloudflare", "state", "v3"),
			// Note: unsafeEnableSharedStorage is NOT set, matching cf dev / @cloudflare/vite-plugin
			workers: [
				{
					config: {
						name: "my-workflow-worker",
						compatibilityDate: "2026-08-15",
						manifest: {
							mainModule: "index.mjs",
							modules: {
								"index.mjs": {
									type: "esm",
									contents: workflowWorkerSource,
								},
							},
						},
						exports: {
							MyWorkflow: {
								type: "workflow",
								name: "my-workflow",
							},
						},
					},
					dev: {
						unsafeRegisterWorker: true,
					},
				},
			],
		});

		// Unrelated peer whose name ("worker") appears unquoted in cloudflare.config.ts.
		const unrelatedPeer = new Miniflare({
			unsafeLocalExplorer: true,
			unsafeDevRegistryPath: registryPath,
			resourcePersistencePath: resolve("other-state", "v3"),
			workers: [
				{
					config: {
						name: "worker",
						compatibilityDate: "2026-08-15",
						manifest: {
							mainModule: "index.mjs",
							modules: {
								"index.mjs": {
									type: "esm",
									contents: workflowWorkerSource,
								},
							},
						},
						exports: {
							MyWorkflow: {
								type: "workflow",
								name: "unrelated-workflow",
							},
						},
					},
					dev: {
						unsafeRegisterWorker: true,
					},
				},
			],
		});

		const env = { CLOUDFLARE_API_TOKEN: undefined };

		try {
			await Promise.all([peer.ready, unrelatedPeer.ready]);

			log.mockClear();
			await runCf(["workflows", "list", "--local"], env);
			const listed = JSON.parse(String(log.mock.calls[0]?.[0])) as unknown;
			expect(listed).toEqual([
				expect.objectContaining({
					name: "my-workflow",
					class_name: "MyWorkflow",
					script_name: "my-workflow-worker",
				}),
			]);

			log.mockClear();
			await runCf(["workflows", "get", "my-workflow", "--local"], env);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual(
				expect.objectContaining({
					name: "my-workflow",
					class_name: "MyWorkflow",
					script_name: "my-workflow-worker",
				})
			);

			log.mockClear();
			await runCf(
				["workflows", "instances", "create", "my-workflow", "--local"],
				env
			);
			const created = JSON.parse(String(log.mock.calls[0]?.[0])) as {
				id: string;
			};
			expect(created.id).toEqual(expect.any(String));

			log.mockClear();
			await runCf(
				[
					"workflows",
					"instances",
					"list",
					"--workflow-name",
					"my-workflow",
					"--local",
				],
				env
			);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual(
				expect.arrayContaining([expect.objectContaining({ id: created.id })])
			);

			log.mockClear();
			await runCf(
				[
					"workflows",
					"instances",
					"get",
					created.id,
					"--workflow-name",
					"my-workflow",
					"--local",
				],
				env
			);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual(
				expect.objectContaining({ status: expect.any(String) })
			);

			log.mockClear();
			await runCf(
				[
					"workflows",
					"instances",
					"terminate",
					created.id,
					"--workflow-name",
					"my-workflow",
					"--status",
					"terminate",
					"--force",
					"--local",
				],
				env
			);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual(
				expect.objectContaining({ status: "terminated" })
			);

			log.mockClear();
			await runCf(
				[
					"workflows",
					"instances",
					"delete",
					created.id,
					"--workflow-name",
					"my-workflow",
					"--force",
					"--local",
				],
				env
			);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual({
				success: true,
			});

			// Synthetic candidate files must be cleaned up after session disposal.
			const remainingCandidates = readdirSync(resolveDevRegistryPath()).filter(
				(name) => name.startsWith("__miniflare_storage_candidate__-")
			);
			expect(remainingCandidates).toEqual([]);
		} finally {
			await Promise.all([peer.dispose(), unrelatedPeer.dispose()]);
		}
	}, 90_000);
});
