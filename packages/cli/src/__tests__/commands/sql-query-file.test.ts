import { writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

describe("cf sql query --file", () => {
	runInTempDir();
	setupMsw();
	const env = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DO_NOT_TRACK: "1",
	};
	const sql = "SELECT 1 FORMAT JSON\n";
	let requests: { contentType: string | null; body: string }[];

	beforeEach(() => {
		captureOutput();
		requests = [];
		writeFileSync("query.sql", sql);
		server.use(
			http.post(`${TEST_BASE_URL}/analytics/sql`, async ({ request }) => {
				requests.push({
					contentType: request.headers.get("content-type"),
					body: await request.text(),
				});
				return HttpResponse.json({ success: true, result: { data: [] } });
			})
		);
	});

	afterEach(() => vi.restoreAllMocks());

	it("sends the file as the query without a <query> positional", async () => {
		const { exitCode } = await runCf(
			["sql", "query", "--file", "query.sql"],
			env
		);
		expect(exitCode).toBe(0);
		expect(requests).toEqual([
			{ contentType: expect.stringContaining("text/plain"), body: sql },
		]);
	});

	it("still sends an inline query as JSON", async () => {
		const { exitCode } = await runCf(["sql", "query", "SELECT 1"], env);
		expect(exitCode).toBe(0);
		expect(requests).toHaveLength(1);
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ query: "SELECT 1" });
	});

	it.each([[[]], [["--body", '{"query":"SELECT 1"}']]])(
		"requires <query> without --file (%j)",
		async (args) => {
			await expect(runCf(["sql", "query", ...args], env)).rejects.toThrow(
				"<query> is required unless --file is set"
			);
			expect(requests).toEqual([]);
		}
	);
});
