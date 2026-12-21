import { writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

describe("Vectorize uploads", () => {
	runInTempDir();
	setupMsw();

	const env = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DO_NOT_TRACK: "1",
	};
	const vectors = '{"id":"sample","values":[1,2]}\n';

	beforeEach(() => {
		captureOutput();
		writeFileSync("vectors.ndjson", vectors);
	});

	it.each([
		["insert", "--file", "error", "vectors.ndjson"],
		["upsert", "--file", "discard", "vectors.ndjson"],
		["insert", "--body", "error", vectors],
		["upsert", "--body", "discard", vectors],
		["insert", "--file", undefined, "vectors.ndjson"],
		["upsert", "--file", undefined, "vectors.ndjson"],
	] as const)(
		"sends %s %s with --unparsable-behavior=%s",
		async (action, source, policy, input) => {
			const requests: {
				search: string;
				contentType: string | null;
				body: string;
			}[] = [];
			server.use(
				http.post(
					`${TEST_BASE_URL}/accounts/test-account/vectorize/v2/indexes/test-idx/${action}`,
					async ({ request }) => {
						requests.push({
							search: new URL(request.url).search,
							contentType: request.headers.get("content-type"),
							body: await request.text(),
						});
						return HttpResponse.json({
							success: true,
							result: { mutationId: "test-mutation" },
						});
					}
				)
			);

			const args = ["vectorize", "vectors", action, "test-idx", source, input];
			if (policy !== undefined) {
				args.push("--unparsable-behavior", policy);
			}
			const { exitCode } = await runCf(args, env);

			expect(exitCode).toBe(0);
			expect(requests).toEqual([
				{
					search: policy === undefined ? "" : `?unparsable-behavior=${policy}`,
					contentType: "application/x-ndjson",
					body: vectors,
				},
			]);
		}
	);
});
