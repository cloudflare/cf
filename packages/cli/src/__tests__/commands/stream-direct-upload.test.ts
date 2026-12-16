import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

describe("stream videos direct-upload create", () => {
	runInTempDir();
	setupMsw();

	const environment = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
	};
	const command = ["stream", "videos", "direct-upload", "create"];
	const expiry = "2027-01-01T00:00:00Z";

	it.each([
		{ flags: [], fields: {} },
		{
			flags: [
				"--expiry",
				expiry,
				"--encoding-mode",
				"default",
				"--require-signed-urls=false",
				"--thumbnail-timestamp-pct",
				"0",
			],
			fields: {
				expiry,
				encodingMode: "default",
				requireSignedURLs: false,
				thumbnailTimestampPct: 0,
			},
		},
	])(
		"only sends explicitly provided fields: $flags",
		async ({ flags, fields }) => {
			const output = vi.spyOn(console, "log").mockImplementation(() => {});
			const expected = { maxDurationSeconds: 3600, ...fields };
			const args = [...command, "--max-duration-seconds", "3600", ...flags];
			const received: unknown[] = [];
			server.use(
				http.post(
					`${TEST_BASE_URL}/accounts/test-account/stream/direct_upload`,
					async ({ request }) => {
						received.push(await request.json());
						return HttpResponse.json({ success: true, result: {} });
					}
				)
			);

			try {
				expect(await runCf([...args, "--dry-run"], environment)).toEqual({
					exitCode: 0,
				});
				expect(JSON.parse(output.mock.calls[0]?.[0]).body).toEqual(expected);
				expect(received).toEqual([]);

				expect(await runCf(args, environment)).toEqual({ exitCode: 0 });
				expect(received).toEqual([expected]);
			} finally {
				output.mockRestore();
			}
		}
	);
});
