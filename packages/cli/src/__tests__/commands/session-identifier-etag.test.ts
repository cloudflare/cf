import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

const ZONE = "00000000000000000000000000000000";
const ETAG = '"session-identifier-etag-1"';

describe("api-security session-identifier ETag (#1109)", () => {
	runInTempDir();
	setupMsw();
	afterEach(() => vi.restoreAllMocks());

	it("exposes the ETag response header from get so it can feed replace --if-match", async () => {
		const output = captureOutput();
		const env = {
			CI: "true",
			CF_SEND_TELEMETRY: "false",
			CLOUDFLARE_API_TOKEN: "test-token",
			CLOUDFLARE_ACCOUNT_ID: "test-account",
			CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		};
		const fields = [{ name: "X-Session", type: "header" }];
		const ifMatch: (string | null)[] = [];
		server.use(
			http.get(`${TEST_BASE_URL}/zones/${ZONE}/session_identifier`, () =>
				HttpResponse.json(
					{ success: true, errors: [], messages: [], result: { fields } },
					{ headers: { ETag: ETAG } }
				)
			),
			http.put(
				`${TEST_BASE_URL}/zones/${ZONE}/session_identifier`,
				({ request }) => {
					ifMatch.push(request.headers.get("if-match"));
					return HttpResponse.json({
						success: true,
						errors: [],
						messages: [],
						result: { fields },
					});
				}
			)
		);

		await runCf(
			["api-security", "session-identifier", "get", "--zone", ZONE],
			env
		);

		// The value a caller needs for `replace --if-match` must be in stdout.
		expect(output.stdout()).toContain(ETAG);

		await runCf(
			[
				"api-security",
				"session-identifier",
				"replace",
				"--zone",
				ZONE,
				"--if-match",
				ETAG,
				"--fields",
				JSON.stringify(fields),
			],
			env
		);
		expect(ifMatch).toEqual([ETAG]);
	});
});
