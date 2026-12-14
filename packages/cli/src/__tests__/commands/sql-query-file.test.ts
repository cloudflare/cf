import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

/**
 * `cf sql query` takes its query as a positional or, through `--file`, as
 * the whole request body. The positional is required only without a file.
 */
describe("cf sql query --file", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
	};
	const SQL_URL = `${TEST_BASE_URL}/analytics/sql`;

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;
	let requests: { contentType: string | null; body: string }[];

	beforeEach(() => {
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
		requests = [];
		server.use(
			http.post(SQL_URL, async ({ request }) => {
				requests.push({
					contentType: request.headers.get("content-type"),
					body: await request.text(),
				});
				return HttpResponse.json({ success: true, result: [] });
			})
		);
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
	});

	it("sends the file without a query positional", async () => {
		await seed({ "query.sql": "SELECT 1;\n" });
		const { exitCode } = await runCf(
			["sql", "query", "--file", "query.sql", "--quiet"],
			ENV
		);
		expect(exitCode).toBe(0);
		expect(requests).toEqual([
			{ contentType: "text/plain", body: "SELECT 1;\n" },
		]);
	});

	it.each([
		[[]],
		[["--file"]],
		[["--file="]],
		[["--no-file"]],
		[["--no-query"]],
		[["--body", '{"query":"SELECT 1"}']],
	])("requires the query without a file path (%j)", async (args) => {
		await expect(runCf(["sql", "query", ...args], ENV)).rejects.toThrow(
			"<query> is required unless --file is set"
		);
		expect(requests).toEqual([]);
	});
});
