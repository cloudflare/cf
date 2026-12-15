import { writeFile } from "node:fs/promises";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { isAgenticOrNonInteractive } from "../../lib/interactive.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

vi.mock("../../lib/interactive.js", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	isAgenticOrNonInteractive: vi.fn(),
}));

/**
 * End-to-end network tests for a generated command (`cf zones list`),
 * driven through the real `runMain` → yargs → API client → `globalThis.fetch`
 * stack with MSW standing in for the Cloudflare API.
 *
 * `zones list` is chosen as the harness exemplar because it's a plain
 * GET `/zones` with no account-id resolution (no interactive picker /
 * extra round-trip to mock) — so the test exercises the full request
 * pipeline cf cares about: auth-header stamping, default-header
 * injection, query-param forwarding, response-envelope unwrapping, and
 * JSON stdout formatting.
 *
 * The client is pointed at a stable test origin via `CLOUDFLARE_API_BASE_URL`
 * (honoured by `createCommandClient`) and authenticated with a fake
 * `CLOUDFLARE_API_TOKEN`. `runInTempDir` isolates HOME/XDG so a
 * developer's real stored OAuth token can't substitute for the env
 * token under test.
 *
 * NOTE: these are unit tests — the MSW server is configured with
 * `onUnhandledFrame: "error"`, so any request that escapes the mocks
 * (i.e. a real call to api.cloudflare.com) fails the test loudly rather
 * than silently hitting the network.
 */
describe("cf zones list (network)", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;
	let errorLogSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.mocked(isAgenticOrNonInteractive).mockReset().mockReturnValue(false);
		// formatOutput writes JSON via console.log; capture it.
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		// Silence the error box renderer (stderr) so failing-path tests
		// don't spam the reporter.
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
		errorLogSpy = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
		errorLogSpy.mockRestore();
	});

	/** Join captured console.log args into a single string for assertions. */
	function stdout(): string {
		return logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");
	}

	function stderr(): string {
		return errorLogSpy.mock.calls
			.map((c: unknown[]) => String(c[0]))
			.join("\n");
	}

	it.each([{ flags: [] }, { flags: ["--quiet"] }])(
		"prints success warnings on stderr (flags: $flags)",
		async ({ flags }) => {
			server.use(
				http.get(`${TEST_BASE_URL}/zones`, () =>
					HttpResponse.json({
						success: true,
						errors: [],
						messages: [
							{ code: 1001, message: "\u001b[31mAPI warning\u001b[0m" },
							null,
							{ message: false },
							"Another\u202ewarning\u2028details\u2029here",
						],
						result: [
							{ id: "zone-1", name: "example.com" },
							{ id: "zone-2", name: "example.org" },
						],
						result_info: { page: 1, total_pages: 1 },
					})
				)
			);

			const { exitCode } = await runCf(["zones", "list", ...flags], ENV);

			expect(exitCode).toBe(0);
			expect(JSON.parse(stdout())).toEqual([
				{ id: "zone-1", name: "example.com" },
				{ id: "zone-2", name: "example.org" },
			]);
			const output = errSpy.mock.calls
				.map((call: unknown[]) => String(call[0]))
				.join("");
			expect(output).toContain("[1001] API warning");
			expect(output).toContain("Another warning details here");
			expect(output).not.toContain("\u001b[31mAPI warning");
		}
	);

	it("retries a rate-limited API read and only prints its successful result", async () => {
		let requests = 0;
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, () => {
				requests++;
				return requests === 1
					? HttpResponse.json(
							{ errors: [{ code: 10000, message: "Rate limited" }] },
							{ status: 429, headers: { "Retry-After": "0" } }
						)
					: HttpResponse.json({ success: true, result: [] });
			})
		);
		await expect(
			runCf(["zones", "list"], { ...ENV, CLOUDFLARE_API_RETRY: undefined })
		).resolves.toEqual({ exitCode: 0 });
		expect(requests).toBe(2);
		expect(stdout()).toBe("[]");
		expect(stderr()).not.toContain("rate_limit_error");
	});

	it("does not retry when the caller owns the retry budget", async () => {
		vi.mocked(isAgenticOrNonInteractive).mockReturnValue(true);
		let requests = 0;
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, () => {
				requests++;
				return HttpResponse.json(
					{ errors: [{ code: 10000, message: "Rate limited" }] },
					{ status: 429, headers: { "Retry-After": "0" } }
				);
			})
		);
		await expect(
			runCf(["zones", "list", "--quiet"], { ...ENV, CLOUDFLARE_API_RETRY: "0" })
		).rejects.toMatchObject({ statusCode: 429 });
		expect(requests).toBe(1);
		expect(stdout()).toBe("");
		const errorLine = errSpy.mock.calls
			.map(([chunk]: unknown[]) => String(chunk))
			.join("")
			.trimEnd()
			.split("\n")
			.at(-1);
		expect(JSON.parse(errorLine ?? "")).toMatchObject({
			error: {
				kind: "api",
				status: 429,
				retryAfter: "0",
				retryAfterMs: 0,
				attempts: 1,
			},
		});
	});

	it("stamps the bearer token and cf default headers on the request", async () => {
		let captured: Headers | undefined;
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, ({ request }) => {
				captured = request.headers;
				return HttpResponse.json({ success: true, result: [] });
			})
		);

		await runCf(["zones", "list"], ENV);

		expect(captured?.get("authorization")).toBe("Bearer test-token");
		expect(captured?.get("user-agent")).toMatch(/^cf-cli\//);
		// X-CF-CLI-Mode is one of the three documented execution modes.
		expect(captured?.get("x-cf-cli-mode")).toMatch(
			/^(interactive|non-interactive|ci)$/
		);
	});

	it("loads supported CLOUDFLARE_ values from .env for the command invocation", async () => {
		const unrelatedName = "CF_UNRELATED_FILE_ONLY_TEST";
		await writeFile(
			".env",
			[
				"CLOUDFLARE_API_TOKEN=file-token",
				`${unrelatedName}=must-not-be-loaded`,
			].join("\n")
		);

		let authorization: string | null = null;
		let fileOnlyValue: string | undefined;
		let unrelatedValue: string | undefined;
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, ({ request }) => {
				authorization = request.headers.get("authorization");
				fileOnlyValue = process.env.CLOUDFLARE_API_TOKEN;
				unrelatedValue = process.env[unrelatedName];
				return HttpResponse.json({ success: true, result: [] });
			})
		);

		const { exitCode } = await runCf(["zones", "list"], {
			CLOUDFLARE_API_TOKEN: undefined,
			CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
			[unrelatedName]: undefined,
		});

		expect(exitCode).toBe(0);
		expect(authorization).toBe("Bearer file-token");
		expect(fileOnlyValue).toBe("file-token");
		expect(unrelatedValue).toBeUndefined();
		expect(process.env.CLOUDFLARE_API_TOKEN).toBeUndefined();
		expect(process.env[unrelatedName]).toBeUndefined();
	});

	it("restores dotenv values when the command fails", async () => {
		await writeFile(".env", "CLOUDFLARE_API_TOKEN=file-token");
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, () =>
				HttpResponse.json(
					{ success: false, errors: [{ message: "failed" }] },
					{ status: 500 }
				)
			)
		);

		await expect(
			runCf(["zones", "list"], {
				CLOUDFLARE_API_TOKEN: undefined,
				CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
			})
		).rejects.toThrow(/500/);

		expect(process.env.CLOUDFLARE_API_TOKEN).toBeUndefined();
	});

	it("forwards filter flags as query parameters", async () => {
		let url: URL | undefined;
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, ({ request }) => {
				url = new URL(request.url);
				return HttpResponse.json({ success: true, result: [] });
			})
		);

		await runCf(
			["zones", "list", "--status", "active", "--per-page", "5"],
			ENV
		);

		expect(url?.searchParams.get("status")).toBe("active");
		expect(url?.searchParams.get("per_page")).toBe("5");
	});

	it("propagates an API error (403) as a thrown failure", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, () =>
				HttpResponse.json(
					{
						success: false,
						errors: [
							{
								code: 9109,
								message: "Unauthorized to access requested resource",
							},
						],
						result: null,
					},
					{ status: 403 }
				)
			)
		);

		// handleError renders the error box (stderr, mocked) then rethrows;
		// runCf only swallows CliExit, so the APIError propagates.
		await expect(runCf(["zones", "list"], ENV)).rejects.toThrow(/403/);
		// Nothing should have been printed to stdout on the failure path.
		expect(stdout()).toBe("");
	});

	it.each([400, 200])(
		"prints messages on stderr for a failed envelope with HTTP %i",
		async (status) => {
			server.use(
				http.get(`${TEST_BASE_URL}/zones`, () =>
					HttpResponse.json(
						{
							success: false,
							errors: [
								{ code: 11004, message: "posture.api.parameter.missing" },
							],
							messages: [
								{
									code: 1001,
									message: "Missing required parameter: 'destination_url'",
								},
							],
						},
						{ status }
					)
				)
			);

			await expect(runCf(["zones", "list"], ENV)).rejects.toThrow(
				"posture.api.parameter.missing"
			);
			expect(stdout()).toBe("");
			expect(stderr()).toContain("[11004] posture.api.parameter.missing");
			expect(stderr()).toContain(
				"[1001] Missing required parameter: 'destination_url'"
			);
			expect(stderr()).toContain("HTTP /zones");
		}
	);

	it.each([
		{ errors: [], messages: [] },
		{ errors: [null, {}], messages: [{ message: false }], result: null },
	])(
		"prints a concise fallback when an envelope has no usable details (%j)",
		async (details) => {
			server.use(
				http.get(`${TEST_BASE_URL}/zones`, () =>
					HttpResponse.json({ success: false, ...details })
				)
			);

			await expect(runCf(["zones", "list"], ENV)).rejects.toThrow(
				"Cloudflare API request failed"
			);
			expect(stdout()).toBe("");
			expect(stderr()).toContain("Cloudflare API request failed");
			expect(stderr()).not.toContain("Body:");
			expect(stderr()).not.toContain('"success"');
		}
	);

	it("propagates a success:false envelope on 2xx", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/zones`, () =>
				HttpResponse.json({
					success: false,
					errors: [{ code: 1000, message: "not ok" }],
					result: null,
				})
			)
		);

		await expect(runCf(["zones", "list"], ENV)).rejects.toThrow("not ok");
		expect(stdout()).toBe("");
	});

	it("--dry-run prints the planned request without hitting the network", async () => {
		// No handler registered: if --dry-run made a request, the
		// onUnhandledFrame:"error" guard would fail the test.
		const { exitCode } = await runCf(
			["zones", "list", "--status", "active", "--dry-run"],
			ENV
		);

		expect(exitCode).toBe(0);
		const out = stdout();
		expect(out).toContain("GET");
		expect(out).toContain("/zones");
		// dry-run surfaces the query params it would send.
		expect(out).toContain("active");
	});
});
