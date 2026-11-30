import { http, HttpResponse } from "msw";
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
 * Multipart flags whose names differ from their form fields
 * (`--require-signed-urls` → `requireSignedURLs`) must appear under the
 * form field name in the dry-run preview, as they do in the real request.
 * See cloudflare/cf#857.
 */
describe("multipart dry-run field names", () => {
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DO_NOT_TRACK: "1",
		NO_COLOR: "1",
	};

	let log: ReturnType<typeof vi.spyOn>;
	let err: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		log = vi.spyOn(console, "log").mockImplementation(() => {});
		err = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});
	afterEach(() => {
		log.mockRestore();
		err.mockRestore();
	});

	function previewBody(): Record<string, unknown> {
		const text = log.mock.calls
			.map((call: unknown[]) => String(call[0]))
			.join("\n");
		return JSON.parse(text).body as Record<string, unknown>;
	}

	it("sends requireSignedURLs in the real images create request", async () => {
		let form: FormData | undefined;
		server.use(
			http.post(
				`${TEST_BASE_URL}/accounts/test-account/images/v1`,
				async ({ request }) => {
					form = await request.formData();
					return HttpResponse.json({ success: true, result: { id: "i1" } });
				}
			)
		);
		const { exitCode } = await runCf(
			[
				"images",
				"create",
				"--url",
				"https://example.com/a.png",
				"--require-signed-urls",
				"--quiet",
			],
			ENV
		);
		expect(exitCode).toBe(0);
		expect(form?.get("requireSignedURLs")).toBe("true");
		expect(form?.has("require-signed-urls")).toBe(false);
	});

	it("previews requireSignedURLs for images create --dry-run", async () => {
		const { exitCode } = await runCf(
			[
				"images",
				"create",
				"--url",
				"https://example.com/a.png",
				"--require-signed-urls",
				"--dry-run",
			],
			ENV
		);
		expect(exitCode).toBe(0);
		const body = previewBody();
		expect(body).toMatchObject({
			requireSignedURLs: true,
			url: "https://example.com/a.png",
		});
		expect(body).not.toHaveProperty("require-signed-urls");
	});

	it("previews requireSignedURLs for images direct-upload --dry-run", async () => {
		const { exitCode } = await runCf(
			["images", "direct-upload", "--require-signed-urls", "--dry-run"],
			ENV
		);
		expect(exitCode).toBe(0);
		const body = previewBody();
		expect(body).toMatchObject({ requireSignedURLs: true });
		expect(body).not.toHaveProperty("require-signed-urls");
	});
});
