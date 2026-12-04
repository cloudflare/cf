import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it, vi } from "vite-plus/test";
import { mockOutputStreams } from "../helpers/capture-output.js";
import {
	createFetchResult,
	server,
	setupMsw,
	TEST_BASE_URL,
} from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

const DATABASE_ID = "51e7c314-456e-4167-b6c3-869ad188fc23";
const DATABASE = `${TEST_BASE_URL}/accounts/test-account/d1/database/${DATABASE_ID}`;
const TRANSFER_URL = "https://transfer.test/dump.sql";
const SIGNED_URL = `${TRANSFER_URL}?signature=test-signature`;
const SQL =
	"CREATE TABLE users (name TEXT);\nINSERT INTO users VALUES ('Zoë');\n";
const ETAG = createHash("md5").update(SQL).digest("hex");
const IMPORT_RESULT = { final_bookmark: "final", num_queries: 2 };
const ENV = {
	CI: "true",
	CLOUDFLARE_API_TOKEN: "test-token",
	CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	CLOUDFLARE_ACCOUNT_ID: "test-account",
};

function response(result: object, status = 200) {
	return HttpResponse.json(createFetchResult(result), { status });
}

const active = (bookmark: string) =>
	response({ success: true, status: "active", at_bookmark: bookmark }, 202);
const complete = (result: object) =>
	response({ success: true, status: "complete", result });

const runImport = (...options: string[]) =>
	runCf(["d1", "import", DATABASE_ID, "--file", "dump.sql", ...options], ENV);

const runExport = (...options: string[]) =>
	runCf(["d1", "export", DATABASE_ID, "--output", "dump.sql", ...options], ENV);

describe("D1 SQL transfers", () => {
	runInTempDir();
	setupMsw();
	const output = mockOutputStreams();

	it("uploads the original SQL bytes and follows import bookmarks to completion", async () => {
		writeFileSync("dump.sql", SQL);
		const calls: unknown[] = [];
		const replies = [
			response({ filename: "remote.sql", upload_url: SIGNED_URL }),
			active("first"),
			active("next"),
			complete(IMPORT_RESULT),
		];
		server.use(
			http.post(`${DATABASE}/import`, async ({ request }) => {
				expect(request.headers.get("authorization")).toBe("Bearer test-token");
				calls.push(await request.json());
				return replies.shift() ?? HttpResponse.error();
			}),
			http.put(TRANSFER_URL, async ({ request }) => {
				expect(request.url).toBe(SIGNED_URL);
				expect(request.headers.get("authorization")).toBeNull();
				expect(request.headers.get("content-length")).toBe(
					String(Buffer.byteLength(SQL))
				);
				calls.push(Buffer.from(await request.arrayBuffer()));
				return new HttpResponse(null, { headers: { ETag: `"${ETAG}"` } });
			})
		);

		expect(await runImport("--force")).toEqual({ exitCode: 0 });
		expect(calls).toEqual([
			{ action: "init", etag: ETAG },
			Buffer.from(SQL),
			{ action: "ingest", etag: ETAG, filename: "remote.sql" },
			{ action: "poll", current_bookmark: "first" },
			{ action: "poll", current_bookmark: "next" },
		]);
		expect(JSON.parse(output.out)).toEqual(IMPORT_RESULT);
	});

	it("handles a completed import from an upload D1 already has", async () => {
		writeFileSync("dump.sql", SQL);
		const calls: unknown[] = [];
		server.use(
			http.post(`${DATABASE}/import`, async ({ request }) => {
				calls.push(await request.json());
				return complete(IMPORT_RESULT);
			})
		);

		expect(await runImport("--force")).toEqual({ exitCode: 0 });
		expect(calls).toEqual([{ action: "init", etag: ETAG }]);
	});

	it("does not start ingestion when the upload ETag differs", async () => {
		writeFileSync("dump.sql", SQL);
		const calls: unknown[] = [];
		server.use(
			http.post(`${DATABASE}/import`, async ({ request }) => {
				calls.push(await request.json());
				return response({ filename: "remote.sql", upload_url: SIGNED_URL });
			}),
			http.put(
				TRANSFER_URL,
				() => new HttpResponse(null, { headers: { ETag: "wrong" } })
			)
		);

		await expect(runImport("--force")).rejects.toThrow(/ETag does not match/);
		expect(calls).toEqual([{ action: "init", etag: ETAG }]);
	});

	it("reports a terminal failure even when D1 responds with HTTP 200", async () => {
		writeFileSync("dump.sql", SQL);
		server.use(
			http.post(`${DATABASE}/import`, () =>
				response({
					success: true,
					status: "error",
					errors: ["SQL statement failed"],
				})
			)
		);

		await expect(runImport("--force")).rejects.toThrow(/SQL statement failed/);
	});

	it("polls an export with the requested table and schema filters and saves the SQL", async () => {
		const calls: unknown[] = [];
		server.use(
			http.post(`${DATABASE}/export`, async ({ request }) => {
				expect(request.headers.get("authorization")).toBe("Bearer test-token");
				calls.push(await request.json());
				return calls.length === 1
					? active("first")
					: complete({ signed_url: SIGNED_URL });
			}),
			http.get(TRANSFER_URL, ({ request }) => {
				expect(request.url).toBe(SIGNED_URL);
				expect(request.headers.get("authorization")).toBeNull();
				return HttpResponse.text(SQL);
			})
		);

		expect(
			await runExport(
				"--force",
				"--table",
				"users",
				"--table",
				"posts",
				"--no-data"
			)
		).toEqual({ exitCode: 0 });
		const body = {
			output_format: "polling",
			dump_options: {
				tables: ["users", "posts"],
				no_schema: false,
				no_data: true,
			},
		};
		expect(calls).toEqual([body, { ...body, current_bookmark: "first" }]);
		expect(readFileSync("dump.sql", "utf8")).toBe(SQL);
		expect(JSON.parse(output.out)).toEqual({ file: "dump.sql" });
	});

	it("preserves an existing export and removes temporary files if downloading fails", async () => {
		writeFileSync("dump.sql", "previous dump");
		server.use(
			http.post(`${DATABASE}/export`, () =>
				complete({ signed_url: SIGNED_URL })
			),
			http.get(TRANSFER_URL, () => new HttpResponse(null, { status: 403 }))
		);

		await expect(runExport("--force")).rejects.toThrow(/download.*HTTP 403/);
		expect(readFileSync("dump.sql", "utf8")).toBe("previous dump");
		expect(
			readdirSync(".").filter((path) => path.startsWith(".cf-d1-export-"))
		).toEqual([]);
	});

	it("discards a partially written SQL dump when the response stream fails", async () => {
		writeFileSync("dump.sql", "previous dump");
		server.use(
			http.post(`${DATABASE}/export`, () =>
				complete({ signed_url: SIGNED_URL })
			)
		);
		let sentChunk = false;
		const body = new ReadableStream(
			{
				pull(controller) {
					if (sentChunk) {
						throw new Error("Connection closed during download");
					}
					sentChunk = true;
					controller.enqueue(Buffer.from(SQL));
				},
			},
			{ highWaterMark: 0 }
		);
		const fetch = globalThis.fetch;
		using fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockImplementation((url, init) =>
				url === SIGNED_URL
					? Promise.resolve(new Response(body))
					: fetch(url, init)
			);

		await expect(runExport("--force")).rejects.toThrow(
			/Connection closed during download/
		);
		expect(fetchMock).toHaveBeenCalledWith(SIGNED_URL, expect.anything());
		expect(readFileSync("dump.sql", "utf8")).toBe("previous dump");
		expect(
			readdirSync(".").filter((path) => path.startsWith(".cf-d1-export-"))
		).toEqual([]);
	});

	it("validates export filters and previews both commands without making requests", async () => {
		await expect(
			runExport("--dry-run", "--no-data", "--no-schema")
		).rejects.toThrow(/Cannot combine/);
		expect(await runExport("--dry-run")).toEqual({ exitCode: 0 });
		expect(JSON.parse(output.getAndClearOut())).toMatchObject({
			command: "cf d1 export",
			databaseId: DATABASE_ID,
			dryRun: true,
		});
		expect(await runImport("--dry-run")).toEqual({ exitCode: 0 });
		expect(JSON.parse(output.out)).toMatchObject({
			command: "cf d1 import",
			databaseId: DATABASE_ID,
			dryRun: true,
		});
		expect(readdirSync(".")).not.toContain("dump.sql");
	});
});
