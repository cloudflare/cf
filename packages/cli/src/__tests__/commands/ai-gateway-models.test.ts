import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

describe("cf ai-gateway models list", () => {
	runInTempDir();
	setupMsw();
	afterEach(() => vi.restoreAllMocks());

	it("queries the account catalog and preserves model IDs and prices", async () => {
		const output = captureOutput();
		const result = [
			{ id: "openai/gpt-4.1", pricing: { currency: "USD", input_tokens: 2 } },
		];
		let query: Record<string, string> | undefined;
		server.use(
			http.get(
				`${TEST_BASE_URL}/accounts/test-account/ai/models`,
				({ request }) => {
					query = Object.fromEntries(new URL(request.url).searchParams);
					return HttpResponse.json({ success: true, result });
				}
			)
		);

		const { exitCode } = await runCf(
			[
				"ai-gateway",
				"models",
				"list",
				"--author",
				"openai",
				"--modality",
				"text-generation",
				"--per-page",
				"5",
				"--examples",
			],
			{
				CLOUDFLARE_API_TOKEN: "test-token",
				CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
				CLOUDFLARE_ACCOUNT_ID: "test-account",
				DO_NOT_TRACK: "1",
			}
		);

		expect(exitCode).toBe(0);
		expect(query).toEqual({
			author: "openai",
			modality: "text-generation",
			per_page: "5",
			examples: "true",
		});
		expect(JSON.parse(output.stdout())).toEqual(result);
	});
});
