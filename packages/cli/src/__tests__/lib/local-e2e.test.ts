import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { Miniflare } from "miniflare";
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

	it("previews a supported local command without the remote API URL", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");

		const result = await runCf(["workflows", "list", "--local", "--dry-run"], {
			CLOUDFLARE_API_TOKEN: undefined,
		});

		expect(result.exitCode).toBe(0);
		const preview = JSON.parse(
			log.mock.calls.map((call: unknown[]) => String(call[0])).join("\n")
		) as Record<string, unknown>;
		expect(preview).toEqual({
			command: "cf workflows list",
			local: true,
			persistTo: join(".cloudflare", "state"),
			method: "GET",
			path: "/workflows",
			pathParams: {},
			bodyKind: "none",
		});
		expect(preview).not.toHaveProperty("url");
		expect(existsSync(".cloudflare")).toBe(false);

		log.mockClear();
		await runCf(
			["workflows", "list", "--local", "--persist-to", "state", "--dry-run"],
			{ CLOUDFLARE_API_TOKEN: undefined }
		);
		expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
			local: true,
			persistTo: "state",
			path: "/workflows",
		});
		expect(existsSync("state")).toBe(false);

		log.mockClear();
		await runCf(["workflows", "list", "--local", "--dry-run"], {
			CLOUDFLARE_API_TOKEN: undefined,
			CLOUDFLARE_API_BASE_URL: "https://api.example.test/v4",
		});
		expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
			path: "/workflows",
		});
	}, 60_000);

	it("rejects a local dry run for a command with no local equivalent", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");
		const databaseId = "00000000-0000-0000-0000-000000000000";

		await expect(
			runCf(
				[
					"d1",
					"query",
					databaseId,
					"--sql",
					"SELECT 1",
					"--local",
					"--dry-run",
				],
				{ CLOUDFLARE_API_TOKEN: undefined }
			)
		).rejects.toThrow(
			`This command has no local equivalent. Re-run without --local to use the Cloudflare API. The local explorer API does not implement POST /d1/database/${databaseId}/query.`
		);
		expect(log).not.toHaveBeenCalled();
		expect(out).not.toHaveBeenCalled();
	}, 60_000);

	it("checks hand-written local dry runs against the local runtime too", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");

		await expect(
			runCf(["workers", "delete", "my-worker", "--local", "--dry-run"], {
				CLOUDFLARE_API_TOKEN: undefined,
			})
		).rejects.toThrow(
			"This command has no local equivalent. Re-run without --local to use the Cloudflare API. The local explorer API does not implement DELETE /workers/workers/my-worker."
		);
		expect(log).not.toHaveBeenCalled();
		expect(out).not.toHaveBeenCalled();
	}, 60_000);

	it("agrees with the real local run when the explorer does not implement a documented route", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");
		const env = { CLOUDFLARE_API_TOKEN: undefined };
		const noLocal =
			/no local equivalent.*re-run without --local.*implement GET \/r2\/buckets\/b\./i;

		await expect(
			runCf(["r2", "buckets", "get", "b", "--local"], env)
		).rejects.toThrow(noLocal);

		log.mockClear();
		out.mockClear();
		await expect(
			runCf(["r2", "buckets", "get", "b", "--local", "--dry-run"], env)
		).rejects.toThrow(noLocal);
		expect(log).not.toHaveBeenCalled();
	}, 60_000);

	it("requires --persist-to outside a project", async () => {
		await expect(
			runCf(
				["kv", "keys", "list", "--namespace-id", "e2e-namespace", "--local"],
				{ CLOUDFLARE_API_TOKEN: undefined }
			)
		).rejects.toThrow(/no cloudflare\.config\.ts found.*--persist-to/i);
	}, 60_000);
});
