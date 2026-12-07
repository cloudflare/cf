import { copyFileSync } from "node:fs";
import { http, HttpResponse } from "msw/http";
import { describe, it } from "vite-plus/test";
import { mockAccountId, mockApiToken } from "../helpers/mock-account-id";
import { mockConsoleMethods } from "../helpers/mock-console";
import { useMockIsTTY } from "../helpers/mock-istty";
import { createFetchResult, msw } from "../helpers/msw";
import { runInTempDir } from "../helpers/run-in-tmp";
import { runWrangler } from "../helpers/run-wrangler";

// cf takes D1 database UUIDs. Wrangler's `--command` maps to `d1 query` or
// `d1 raw` with `--sql`, and SQL dumps can be loaded with `d1 import --file`.

describe("execute", () => {
	const std = mockConsoleMethods();
	runInTempDir();
	const { setIsTTY } = useMockIsTTY();

	// Wrangler-specific flags, version banner, and binding resolution.
	it.skip("should expect either --command or --file", async () => {});
	it.skip("should reject use of both --command and --file", async () => {});
	it.skip("should reject the use of --remote with --local", async () => {});
	it.skip("should reject the use of --preview with --local", async () => {});
	it.skip("should reject the use of --preview with --local with --json", async () => {});
	it.skip("should show banner by default", async () => {});
	it.skip("should execute locally without database_id", async () => {});

	// Ported: cf requires authentication for the remote (only) path.
	// With no `CLOUDFLARE_API_TOKEN` and no stored OAuth token (the
	// `runInTempDir()` HOME stub isolates the on-disk token store),
	// `createCommandClient` → `getAuthToken()` throws before any
	// request leaves the process.
	it("should require login when running against prod", async ({ expect }) => {
		setIsTTY(false);
		await expect(
			runWrangler("d1 query xxxx --sql 'select 1;'", {
				CLOUDFLARE_API_TOKEN: undefined,
			})
		).rejects.toThrow(/No authentication token found/i);
	});

	it("should reject a binary SQLite DB", async ({ expect }) => {
		setIsTTY(false);
		copyFileSync(
			new URL("./fixtures/db.sqlite3", import.meta.url),
			"db.sqlite3"
		);
		await expect(
			runWrangler(
				"d1 import 51e7c314-456e-4167-b6c3-869ad188fc23 --file db.sqlite3 --local --persist-to state"
			)
		).rejects.toThrow(
			"Provided file is a binary SQLite database file instead of an SQL text file."
		);
	});

	describe("with credentials", () => {
		mockAccountId({ accountId: "some-account-id" });
		mockApiToken();

		// Ported (assertion loosened): cf's `--sql @<path>` ingestion
		// wraps the `node:fs` read failure in a friendly message rather
		// than throwing wrangler's `UserError` type. We only assert it
		// rejects with a sensible message naming the missing file.
		it("should throw a UserError if file does not exist", async ({
			expect,
		}) => {
			setIsTTY(false);
			await expect(
				runWrangler("d1 query xxxx --sql @does-not-exist.sql")
			).rejects.toThrow(/cannot read file at 'does-not-exist\.sql'/i);
		});

		// Ported (assertion loosened): cf surfaces an API constraint
		// failure as the SDK's `APIError`. The exact code-level message
		// is forge/SDK territory; here we just assert cf rejects rather
		// than silently succeeding.
		it("should treat SQLite constraint errors as UserErrors", async ({
			expect,
		}) => {
			setIsTTY(false);
			msw.use(
				http.post(
					"*/accounts/:accountId/d1/database/:databaseId/query",
					async () => {
						return HttpResponse.json(
							createFetchResult(null, false, [
								{
									code: 7500,
									message: "UNIQUE constraint failed: users.email",
								},
							]),
							{ status: 400 }
						);
					},
					{ once: true }
				)
			);
			await expect(
				runWrangler(
					"d1 query xxxx --sql \"insert into users (email) values ('a@b.com');\""
				)
			).rejects.toThrow(/UNIQUE constraint failed: users.email/i);
		});

		// Ported without `--json` (cf is always JSON): assert that stdout
		// is valid, parseable JSON matching the query result.
		it("should output valid JSON with --json flag", async ({ expect }) => {
			setIsTTY(false);
			msw.use(
				http.post(
					"*/accounts/:accountId/d1/database/:databaseId/query",
					async () => {
						return HttpResponse.json(
							createFetchResult([
								{
									results: [{ id: 1, name: "Alice" }],
									success: true,
									meta: { duration: 1.23 },
								},
							])
						);
					},
					{ once: true }
				)
			);
			await runWrangler("d1 query xxxx --sql 'select * from users;'");
			let parsed: unknown;
			expect(() => (parsed = JSON.parse(std.out))).not.toThrow();
			expect(parsed).toEqual([
				{
					results: [{ id: 1, name: "Alice" }],
					success: true,
					meta: { duration: 1.23 },
				},
			]);
		});

		// Ported without `--json` (cf is always JSON): a SQL NULL comes
		// back as JSON `null` and must pass through unchanged.
		it("should output JSON null for SQL NULL values with --json flag", async ({
			expect,
		}) => {
			setIsTTY(false);
			msw.use(
				http.post(
					"*/accounts/:accountId/d1/database/:databaseId/query",
					async () => {
						return HttpResponse.json(
							createFetchResult([
								{
									results: [{ id: 1, name: null }],
									success: true,
									meta: { duration: 0.5 },
								},
							])
						);
					},
					{ once: true }
				)
			);
			await runWrangler("d1 query xxxx --sql 'select id, name from users;'");
			const parsed = JSON.parse(std.out);
			expect(parsed[0].results[0]).toHaveProperty("name", null);
			expect(parsed[0].results[0].name).toBeNull();
		});
	});

	describe("duration formatting", () => {
		mockAccountId({ accountId: "some-account-id" });
		mockApiToken();

		// cf doesn't print a "🚣 Executed N command in Xms" banner; it
		// just outputs the JSON result of the query call. The original
		// assertion is wrangler-only output, so the port verifies the
		// cf-shape: the request reaches the right URL and the SDK
		// surfaces the result JSON on stdout.
		it("should format duration to 2 decimal places in milliseconds for remote execution", async ({
			expect,
		}) => {
			setIsTTY(false);

			msw.use(
				http.post(
					"*/accounts/:accountId/d1/database/:databaseId/query",
					async ({ params }) => {
						expect(params.accountId).toEqual("some-account-id");
						expect(params.databaseId).toEqual("xxxx");
						return HttpResponse.json(
							createFetchResult([
								{
									results: [{ result: 1 }],
									success: true,
									meta: { duration: 123.456 },
								},
							])
						);
					}
				)
			);

			await runWrangler("d1 query xxxx --sql 'select 1;'");
			const parsed = JSON.parse(std.out);
			expect(parsed).toMatchObject([
				{
					results: [{ result: 1 }],
					success: true,
					meta: { duration: 123.456 },
				},
			]);
		});

		it("should format batch execution duration with 2 decimal places", async ({
			expect,
		}) => {
			setIsTTY(false);

			msw.use(
				http.post(
					"*/accounts/:accountId/d1/database/:databaseId/query",
					async ({ params }) => {
						expect(params.accountId).toEqual("some-account-id");
						expect(params.databaseId).toEqual("xxxx");
						return HttpResponse.json(
							createFetchResult([
								{
									results: [{ result: 1 }],
									success: true,
									meta: { duration: 100 },
								},
								{
									results: [{ result: 2 }],
									success: true,
									meta: { duration: 200.5 },
								},
								{
									results: [{ result: 3 }],
									success: true,
									meta: { duration: 50.25 },
								},
							])
						);
					}
				)
			);

			await runWrangler("d1 query xxxx --sql 'select 1; select 2; select 3;'");
			const parsed = JSON.parse(std.out);
			expect(parsed).toHaveLength(3);
			expect(parsed[0].meta.duration).toBe(100);
			expect(parsed[1].meta.duration).toBe(200.5);
			expect(parsed[2].meta.duration).toBe(50.25);
		});
	});
});
