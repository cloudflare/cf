import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

// cloudflare/cf#860: repeated flags for arrays of numbers must send numbers.
describe("number array body flags", () => {
	runInTempDir();
	setupMsw();
	afterEach(() => vi.restoreAllMocks());
	const env = {
		CI: "true",
		CF_SEND_TELEMETRY: "false",
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};
	const args = [
		"vectorize",
		"vectors",
		"query",
		"test-idx",
		"--vector",
		"0.1",
		"0.2",
		"0.3",
	];

	it("previews --vector as numbers", async () => {
		const output = captureOutput();
		await runCf([...args, "--dry-run"], env);
		const preview = JSON.parse(output.stdout()) as {
			body: Record<string, unknown>;
		};
		expect(preview.body.vector).toEqual([0.1, 0.2, 0.3]);
	});

	it("sends --vector as numbers", async () => {
		captureOutput();
		let sent: Record<string, unknown> | undefined;
		server.use(
			http.post(
				`${TEST_BASE_URL}/accounts/test-account/vectorize/v2/indexes/test-idx/query`,
				async ({ request }) => {
					sent = (await request.json()) as Record<string, unknown>;
					return HttpResponse.json({
						success: true,
						errors: [],
						messages: [],
						result: { count: 0, matches: [] },
					});
				}
			)
		);
		await runCf(args, env);
		expect(sent?.vector).toEqual([0.1, 0.2, 0.3]);
	});
});
