import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

// cloudflare/cf#855: editing one property of an existing video must not
// reset settings the user did not pass, such as requireSignedURLs.
describe("cf stream videos edit", () => {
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
		"stream",
		"videos",
		"edit",
		"video-uid",
		"--creator",
		"test123",
	];

	it("previews only the flags that were passed", async () => {
		const output = captureOutput();
		await runCf([...args, "--dry-run"], env);
		const preview = JSON.parse(output.stdout()) as {
			body: Record<string, unknown>;
		};
		expect(preview.body).toEqual({ creator: "test123" });
	});

	it("sends only the flags that were passed", async () => {
		captureOutput();
		let sent: unknown;
		server.use(
			http.post(
				`${TEST_BASE_URL}/accounts/test-account/stream/video-uid`,
				async ({ request }) => {
					sent = await request.json();
					return HttpResponse.json({
						success: true,
						errors: [],
						messages: [],
						result: { uid: "video-uid", creator: "test123" },
					});
				}
			)
		);
		await runCf(args, env);
		expect(sent).toEqual({ creator: "test123" });
	});
});
