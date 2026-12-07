import {
	UserError,
	APIError as WorkersUtilsAPIError,
} from "@cloudflare/workers-utils";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { abortedResponse, unknownResponse } from "../../api/error.js";
import { handleError, MissingCredentialsError } from "../../lib/errors.js";
import { ApiError, ApiTimeoutError } from "#api";

/**
 * Unit tests for `lib/errors.ts` — the central `handleError` funnel that
 * `main()` runs every rejected command through.
 *
 * Contracts under test:
 *  - **Rethrow fidelity.** `handleError` returns the input error
 *    unchanged so `main()` can rethrow it and callers / tests can still
 *    inspect the original shape (status, code, message).
 *  - **APIError rendering.** The boxed report surfaces each
 *    `{code, message}` entry in errors and messages plus a status/request
 *    tail line, with the host stripped to a path-only request line.
 *  - **Status hints.** 401 → `cf auth login`; 403 → token-permissions
 *    hint. (Per AGENTS.md these are status-level only — no per-code
 *    knowledge lives here.)
 *  - **Token redaction.** Under `DEBUG`, stack traces are emitted but
 *    long token-shaped strings are redacted.
 *
 * Colors are off in tests (chalk level 0), so the rendered box is plain
 * text and we assert on substrings.
 */
describe("handleError", () => {
	let errSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		errSpy.mockRestore();
		vi.unstubAllEnvs();
	});

	/** All text written to stderr, concatenated. */
	function stderr(): string {
		return errSpy.mock.calls.map((c: unknown[]) => c.join(" ")).join("\n");
	}

	it("returns the same error instance it was given (rethrow contract)", () => {
		const err = new Error("boom");
		expect(handleError(err)).toBe(err);
	});

	it("recommends a temporary account when credentials are missing", () => {
		handleError(new MissingCredentialsError("No authentication token found."));
		expect(stderr()).toContain("--temporary-account");

		errSpy.mockClear();
		handleError(
			Object.assign(
				new UserError("Authentication required; wording may change.", {
					telemetryMessage: "cfetch auth login required",
				}),
				{ reason: "no-credentials-non-interactive" }
			)
		);
		expect(stderr()).toContain("--temporary-account");
	});

	it("does not recommend a temporary account when OAuth credentials expire", () => {
		errSpy.mockClear();
		handleError(
			Object.assign(
				new UserError(
					"Not logged in. Your auth token has expired and could not be refreshed, and the environment is non-interactive. Run `cf auth login` in an interactive terminal or set a CLOUDFLARE_API_TOKEN.",
					{ telemetryMessage: "cfetch auth login required" }
				),
				{ reason: "token-expired-non-interactive" }
			)
		);
		expect(stderr()).toContain("cf auth login");
		expect(stderr()).not.toContain("--temporary-account");
	});

	it("does not recommend a temporary account for network or unrelated errors", () => {
		errSpy.mockClear();
		handleError(
			new UserError(
				"Not logged in. Your auth token has expired and could not be refreshed because the Cloudflare auth server could not be reached.",
				{ telemetryMessage: "cfetch auth login required" }
			)
		);
		expect(stderr()).not.toContain("--temporary-account");

		errSpy.mockClear();
		handleError(new Error("Request failed"));
		expect(stderr()).not.toContain("--temporary-account");
	});

	describe("APIError", () => {
		it("renders code, message, status text, and a path-only request line", () => {
			const err = new ApiError({
				message: "Bad Request",
				statusCode: 400,
				body: {
					success: false,
					errors: [{ code: 7003, message: "Invalid foo" }],
				},
				rawResponse: {
					status: 400,
					statusText: "Bad Request",
					url: "https://api.cloudflare.com/client/v4/accounts/abc/foo",
					headers: new Headers(),
					redirected: false,
					type: "basic",
				},
			});
			expect(handleError(err)).toBe(err);
			const out = stderr();
			expect(out).toContain("APIError");
			expect(out).toContain("7003");
			expect(out).toContain("Invalid foo");
			expect(out).toContain("400 Bad Request");
			expect(out).toContain("/accounts/abc/foo");
			expect(out).not.toContain("api.cloudflare.com");
		});

		it("renders without a request line when none is attached", () => {
			const err = new ApiError({
				message: "Server Error",
				statusCode: 500,
				body: {
					success: false,
					errors: [{ code: 1000, message: "kaboom" }],
				},
			});
			handleError(err);
			const out = stderr();
			expect(out).toContain("500 Internal Server Error");
			expect(out).toContain("kaboom");
		});

		it("renders supplementary messages after errors and before the status", () => {
			const err = new ApiError({
				statusCode: 400,
				body: {
					success: false,
					errors: [{ code: 11004, message: "posture.api.parameter.missing" }],
					messages: [
						{
							code: 1001,
							message: "Missing required parameter: 'destination_url'",
						},
						{ code: 1002, message: "Missing required parameter: 'name'" },
					],
				},
			});

			expect(handleError(err)).toBe(err);
			const out = stderr();
			expect(out.match(/\[\d+\]/g)).toEqual(["[11004]", "[1001]", "[1002]"]);
			expect(out).toContain("posture.api.parameter.missing");
			expect(out).toContain("Missing required parameter: 'destination_url'");
			expect(out).toContain("Missing required parameter: 'name'");
			expect(out.match(/400 Bad Request/g)).toHaveLength(1);
		});

		it("renders supplementary text without labelling it as another error", () => {
			handleError(
				new ApiError({
					statusCode: 400,
					body: {
						errors: [{ message: "Request failed" }],
						messages: [
							"Missing parameter 'destination_url'",
							{ message: "Use an HTTPS destination" },
						],
					},
				})
			);
			const out = stderr();
			expect(out).toContain("[error] Request failed");
			expect(out).toContain("Missing parameter 'destination_url'");
			expect(out).toContain("Use an HTTPS destination");
			expect(out.match(/\[error\]/g)).toHaveLength(1);
		});

		it("renders messages when the response has no errors array", () => {
			handleError(
				new ApiError({
					statusCode: 400,
					body: { messages: [{ code: 1001, message: "Invalid parameter" }] },
				})
			);
			expect(stderr()).toContain("[1001] Invalid parameter");
			expect(stderr()).not.toContain("Body:");
		});

		it.each([undefined, null, [], {}, [null, 42, {}, { message: false }]])(
			"ignores absent, empty, or malformed messages (%j)",
			(messages) => {
				handleError(
					new ApiError({
						statusCode: 400,
						body: {
							errors: [{ code: 1000, message: "Invalid input" }],
							messages,
						},
					})
				);
				expect(stderr()).toContain("[1000] Invalid input");
				expect(stderr()).not.toContain("[error]");
			}
		);

		it("hints to log in on 401", () => {
			handleError(
				new ApiError({
					message: "Unauthorized",
					statusCode: 401,
					body: { errors: [] },
				})
			);
			expect(stderr()).toContain("cf auth login");
		});

		it("hints to check permissions on 403", () => {
			handleError(
				new ApiError({
					message: "Forbidden",
					statusCode: 403,
					body: { errors: [] },
				})
			);
			expect(stderr()).toContain("Check your API token permissions");
		});

		it("does not emit an auth hint for a 404", () => {
			handleError(
				new ApiError({
					message: "Not Found",
					statusCode: 404,
					body: { errors: [] },
				})
			);
			const out = stderr();
			expect(out).not.toContain("cf auth login");
			expect(out).not.toContain("Check your API token permissions");
		});
	});

	// The deploy path throws @cloudflare/workers-utils' APIError, a
	// different class from the API client's. Its actionable detail lives in
	// `.notes`, not `.error.errors` — `handleError` must surface those or
	// the failure reads as an opaque "request failed".
	describe("workers-utils APIError (deploy path)", () => {
		it("surfaces the notes rather than the generic envelope message", () => {
			const err = new WorkersUtilsAPIError({
				text: "A request to the Cloudflare API (/accounts/abc/workers/assets/upload?base64=true) failed.",
				notes: [
					{
						text: "Invalid Content-Type header. The request body must be in multipart/form-data.",
					},
				],
				status: 400,
				telemetryMessage: false,
			});
			err.code = -1;
			expect(handleError(err)).toBe(err);
			const out = stderr();
			expect(out).toContain("APIError");
			expect(out).toContain("[-1]");
			expect(out).toContain(
				"Invalid Content-Type header. The request body must be in multipart/form-data."
			);
			expect(out).toContain("400 Bad Request");
		});

		it("falls back to the message when there are no notes", () => {
			const err = new WorkersUtilsAPIError({
				text: "A request to the Cloudflare API (/accounts/abc/foo) failed.",
				notes: [],
				status: 500,
				telemetryMessage: false,
			});
			handleError(err);
			const out = stderr();
			expect(out).toContain("A request to the Cloudflare API");
			expect(out).toContain("500 Internal Server Error");
		});

		it("hints to log in on 401", () => {
			handleError(
				new WorkersUtilsAPIError({
					text: "nope",
					notes: [],
					status: 401,
					telemetryMessage: false,
				})
			);
			expect(stderr()).toContain("cf auth login");
		});
	});

	describe("plain Error", () => {
		it("renders the message and returns the error", () => {
			const err = new Error("something went wrong");
			expect(handleError(err)).toBe(err);
			expect(stderr()).toContain("something went wrong");
		});

		it("redacts token-shaped strings from the stack and cause chain under DEBUG", () => {
			vi.stubEnv("DEBUG", "1");
			const token = "a".repeat(48);
			const cause = Object.assign(
				new Error("unable to get local issuer cert"),
				{
					code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
				}
			);
			cause.stack = `Error: unable to get local issuer cert\n    at tls (${token})`;
			const err = new TypeError("fetch failed", { cause });
			err.stack = `TypeError: fetch failed\n    at leak (${token})`;
			handleError(err);
			const out = stderr();
			expect(out).toContain("[REDACTED]");
			expect(out).toContain("[cause]:");
			expect(out).toContain("UNABLE_TO_GET_ISSUER_CERT_LOCALLY");
			expect(out).not.toContain(token);
		});

		it("keeps intentional non-network wrapper messages unchanged outside DEBUG", () => {
			const cause = new Error(
				"end of central directory record signature not found"
			);
			const err = new Error("Export archive is truncated or corrupt.", {
				cause,
			});
			handleError(err);
			const out = stderr();
			expect(out).toContain("Export archive is truncated or corrupt.");
			expect(out).not.toContain("central directory");
		});
	});

	describe("network and TLS errors", () => {
		beforeEach(() => {
			vi.stubEnv("NODE_USE_SYSTEM_CA", "");
			vi.stubEnv("NODE_USE_ENV_PROXY", "");
			vi.stubEnv("NODE_OPTIONS", "");
			vi.stubEnv("HTTPS_PROXY", "");
			vi.stubEnv("https_proxy", "");
			vi.stubEnv("HTTP_PROXY", "");
			vi.stubEnv("http_proxy", "");
		});

		it.each([
			{
				code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
				message: "unable to get local issuer certificate",
			},
			{
				code: "SELF_SIGNED_CERT_IN_CHAIN",
				message: "self-signed certificate in certificate chain",
			},
			{
				code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
				message: "unable to verify the first certificate",
			},
			{
				code: "DEPTH_ZERO_SELF_SIGNED_CERT",
				message:
					"self-signed certificate; if the root CA is installed locally, try running Node.js with --use-system-ca",
			},
		])(
			"surfaces TLS cause ($code) and recommends NODE_EXTRA_CA_CERTS / NODE_USE_SYSTEM_CA=1 on a single hint line",
			({ code, message }) => {
				const cause = Object.assign(new Error(message), { code });
				const err = new TypeError("fetch failed", { cause });

				expect(handleError(err)).toBe(err);
				const out = stderr();
				expect(out).toContain(`(${code})`);
				expect(out).toContain("NODE_EXTRA_CA_CERTS");
				expect(out).toContain("NODE_USE_SYSTEM_CA=1");
				expect(out).not.toContain("try running Node.js with --use-system-ca");
				// Hint must stay single-line so `hint()` never prints an unprefixed second line.
				const hintLine = out
					.split("\n")
					.find((line) => line.includes("NODE_EXTRA_CA_CERTS"));
				expect(hintLine).toContain("NODE_USE_SYSTEM_CA=1");
			}
		);

		it("prioritizes NODE_EXTRA_CA_CERTS over persistent NODE_USE_SYSTEM_CA=1 on macOS", () => {
			const platformSpy = vi
				.spyOn(process, "platform", "get")
				.mockReturnValue("darwin");
			try {
				const err = new TypeError("fetch failed", {
					cause: Object.assign(
						new Error("unable to get local issuer certificate"),
						{
							code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
						}
					),
				});

				handleError(err);
				const out = stderr();
				expect(out).toContain("Set NODE_EXTRA_CA_CERTS=<path>");
				expect(out).toContain("retry once with NODE_USE_SYSTEM_CA=1 cf ...");
				expect(out).not.toContain("set NODE_USE_SYSTEM_CA=1");
			} finally {
				platformSpy.mockRestore();
			}
		});

		it("detects untrusted CA errors by exact OpenSSL message even without a code", () => {
			const err = new TypeError("fetch failed", {
				cause: new Error("unable to verify the first certificate"),
			});

			handleError(err);
			const out = stderr();
			expect(out).toContain("unable to verify the first certificate");
			expect(out).toContain("NODE_EXTRA_CA_CERTS");
		});

		it("does not misclassify non-network errors mentioning self-signed certificates or EPIPE", () => {
			vi.stubEnv("HTTPS_PROXY", "http://proxy.corp.invalid:8080");
			const validationErr = new Error(
				"Cannot upload a self-signed certificate without a chain."
			);
			handleError(validationErr);
			const validationOut = stderr();
			expect(validationOut).toContain(
				"Cannot upload a self-signed certificate without a chain."
			);
			expect(validationOut).not.toContain("NODE_EXTRA_CA_CERTS");
			expect(validationOut).not.toContain("NODE_USE_SYSTEM_CA");
			expect(validationOut).not.toContain("HTTPS_PROXY");

			errSpy.mockClear();
			const epipeErr = Object.assign(new Error("write EPIPE"), {
				code: "EPIPE",
			});
			handleError(epipeErr);
			const epipeOut = stderr();
			expect(epipeOut).toContain("write EPIPE");
			expect(epipeOut).not.toContain("HTTPS_PROXY");
		});

		it("uses Windows syntax for the TLS hint on win32", () => {
			const platformSpy = vi
				.spyOn(process, "platform", "get")
				.mockReturnValue("win32");
			try {
				const err = new TypeError("fetch failed", {
					cause: Object.assign(
						new Error("unable to get local issuer certificate"),
						{
							code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
						}
					),
				});

				handleError(err);
				const out = stderr();
				expect(out).toContain("NODE_EXTRA_CA_CERTS");
				expect(out).toContain('$env:NODE_USE_SYSTEM_CA="1"');
				expect(out).toContain("set NODE_USE_SYSTEM_CA=1");
				expect(out).not.toContain("NODE_USE_SYSTEM_CA=1 cf");
			} finally {
				platformSpy.mockRestore();
			}
		});

		it.each([
			{ env: "NODE_USE_SYSTEM_CA", value: "1" },
			{ env: "NODE_OPTIONS", value: "--use-system-ca" },
		])(
			"adjusts the TLS hint when system CAs are already enabled via $env",
			({ env, value }) => {
				vi.stubEnv(env, value);
				const err = new TypeError("fetch failed", {
					cause: Object.assign(
						new Error("unable to get local issuer certificate"),
						{
							code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
						}
					),
				});

				handleError(err);
				const out = stderr();
				expect(out).toContain("even with system CAs enabled");
				expect(out).toContain("NODE_EXTRA_CA_CERTS");
				expect(out).not.toContain("NODE_USE_SYSTEM_CA=1 cf");
			}
		);

		it.each([
			{
				code: "CERT_HAS_EXPIRED",
				message: "certificate has expired",
			},
			{
				code: "ERR_TLS_CERT_ALTNAME_INVALID",
				message: "Hostname/IP does not match certificate's altnames",
			},
		])(
			"surfaces $code without NODE_USE_SYSTEM_CA or proxy hints even when HTTPS_PROXY is set",
			({ code, message }) => {
				vi.stubEnv("HTTPS_PROXY", "http://proxy.corp.invalid:8080");
				vi.stubEnv("NODE_USE_ENV_PROXY", "1");
				const err = new TypeError("fetch failed", {
					cause: Object.assign(new Error(message), { code }),
				});

				handleError(err);
				const unwrapped = stderr().replace(/\n│ /g, " ");
				expect(unwrapped).toContain(`${message} (${code})`);
				expect(unwrapped).not.toContain("NODE_USE_SYSTEM_CA");
				expect(unwrapped).not.toContain("HTTPS_PROXY");
			}
		);

		it("renders transport ApiErrors as network errors rather than Envelope Error", () => {
			const tlsErr = Object.assign(
				new Error("unable to get local issuer certificate"),
				{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
			);
			const fetchErr = new TypeError("fetch failed", { cause: tlsErr });
			const err = new ApiError({
				message:
					"fetch failed: unable to get local issuer certificate (UNABLE_TO_GET_ISSUER_CERT_LOCALLY)",
				rawResponse: unknownResponse,
				cause: fetchErr,
			});

			expect(handleError(err)).toBe(err);
			const out = stderr();
			expect(out).toContain("Error");
			expect(out).not.toContain("APIError");
			expect(out).not.toContain("Envelope Error");
			expect(out).toContain("unable to get local issuer certificate");
			expect(out).toContain("UNABLE_TO_GET_ISSUER_CERT_LOCALLY");
			expect(out).toContain("NODE_USE_SYSTEM_CA=1");
			// Deduplicated — cause should not be repeated.
			expect(out.match(/UNABLE_TO_GET_ISSUER_CERT_LOCALLY/g)).toHaveLength(1);
		});

		it("keeps ApiEnvelopeError rendered as APIError / Envelope Error", () => {
			const err = new ApiError({
				message: "Envelope failure",
				body: {
					success: false,
					errors: [{ code: 1000, message: "Envelope failure" }],
				},
			});
			err.name = "ApiEnvelopeError";

			handleError(err);
			const out = stderr();
			expect(out).toContain("APIError");
			expect(out).toContain("Envelope Error");
			expect(out).toContain("[1000]");
		});

		it("renders DNS errors with a connectivity hint and no duplicate code", () => {
			const cause = Object.assign(
				new Error("getaddrinfo ENOTFOUND api.example.invalid"),
				{ code: "ENOTFOUND" }
			);
			const err = new TypeError("fetch failed", { cause });

			handleError(err);
			const out = stderr();
			expect(out).toContain("getaddrinfo ENOTFOUND api.example.invalid");
			expect(out).not.toContain("(ENOTFOUND)");
			expect(out).toContain("Could not resolve the hostname");
		});

		it("renders dual-stack AggregateError causes", () => {
			const err = new TypeError("fetch failed", {
				cause: new AggregateError([
					new Error("connect ECONNREFUSED ::1:59999"),
					new Error("connect ECONNREFUSED 127.0.0.1:59999"),
				]),
			});

			handleError(err);
			// errorBlock wraps at 78 columns, inserting a gutter prefix between lines.
			const unwrapped = stderr().replace(/\n│ /g, " ");
			expect(unwrapped).toContain("connect ECONNREFUSED ::1:59999");
			expect(unwrapped).toContain("connect ECONNREFUSED 127.0.0.1:59999");
		});

		it("renders ApiTimeoutError without Envelope Error or AbortError noise", () => {
			const err = new ApiTimeoutError(
				"Timeout exceeded when calling GET /accounts/abc/zones.",
				{ cause: new DOMException("This operation was aborted", "AbortError") }
			);

			expect(handleError(err)).toBe(err);
			const out = stderr();
			expect(out).toContain(
				"Timeout exceeded when calling GET /accounts/abc/zones."
			);
			expect(out).not.toContain("Envelope Error");
			expect(out).not.toContain("This operation was aborted");
			expect(out).toContain("timed out");
		});

		it("renders wrapped requestApi timeout errors with a timeout hint and no AbortError noise", () => {
			const err = new Error("Request timed out after 30000ms", {
				cause: new DOMException("This operation was aborted", "AbortError"),
			});

			handleError(err);
			const out = stderr();
			expect(out).toContain("Request timed out after 30000ms");
			expect(out).not.toContain("This operation was aborted");
			expect(out).toContain("timed out before receiving a response");
		});

		it("does not emit network hints for user-aborted requests", () => {
			vi.stubEnv("HTTPS_PROXY", "http://127.0.0.1:8080");
			const err = new ApiError({
				message: "The user aborted a request",
				rawResponse: abortedResponse,
				cause: new DOMException("Aborted", "AbortError"),
			});

			handleError(err);
			const out = stderr();
			expect(out).toContain("The user aborted a request");
			expect(out).not.toContain("Envelope Error");
			expect(out).not.toContain("HTTPS_PROXY");
			expect(out).not.toContain("timed out");
		});

		it("surfaces the TLS cause on wrapped fetch errors like docs search", () => {
			const tlsErr = Object.assign(
				new Error("unable to get local issuer certificate"),
				{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
			);
			const err = new Error(
				"Unable to reach Cloudflare docs search. Check your connection and try again.",
				{ cause: new TypeError("fetch failed", { cause: tlsErr }) }
			);

			handleError(err);
			const unwrapped = stderr().replace(/\n│ /g, " ");
			expect(unwrapped).toContain("Unable to reach Cloudflare docs search.");
			expect(unwrapped).toContain(
				"Cause: unable to get local issuer certificate (UNABLE_TO_GET_ISSUER_CERT_LOCALLY)"
			);
			expect(unwrapped).not.toContain("fetch failed");
			expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
		});

		it("surfaces ErrorAuthServerUnreachable TLS causes without duplicating the error code", () => {
			const tlsErr = Object.assign(
				new Error(
					"unable to get local issuer certificate; if the root CA is installed locally, try running Node.js with --use-system-ca"
				),
				{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
			);
			const err = new Error(
				"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY).",
				{ cause: new TypeError("fetch failed", { cause: tlsErr }) }
			);
			err.name = "ErrorAuthServerUnreachable";

			handleError(err);
			const unwrapped = stderr().replace(/\n│ /g, " ");
			expect(unwrapped).toContain(
				"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Cause: unable to get local issuer certificate"
			);
			expect(
				unwrapped.match(/UNABLE_TO_GET_ISSUER_CERT_LOCALLY/g)?.length
			).toBe(1);
			expect(unwrapped).not.toContain("fetch failed");
			expect(unwrapped).not.toContain("--use-system-ca");
			expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
			expect(unwrapped).toContain("NODE_USE_SYSTEM_CA=1");
		});

		it("surfaces ErrorAuthServerUnreachable timeouts cleanly with a timeout hint", () => {
			const err = new Error(
				"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (timed out after 30 seconds).",
				{
					cause: new DOMException(
						"The operation was aborted due to timeout",
						"TimeoutError"
					),
				}
			);
			err.name = "ErrorAuthServerUnreachable";

			handleError(err);
			const unwrapped = stderr().replace(/\n│ /g, " ");
			expect(unwrapped).toContain(
				"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (timed out after 30 seconds)."
			);
			expect(unwrapped).not.toContain(
				"The operation was aborted due to timeout"
			);
			expect(unwrapped).toContain("timed out before receiving a response");
		});

		it("hints about proxy settings when NODE_USE_ENV_PROXY=1 is enabled on connection errors", () => {
			vi.stubEnv("HTTPS_PROXY", "http://127.0.0.1:8080");
			vi.stubEnv("NODE_USE_ENV_PROXY", "1");
			const err = new TypeError("fetch failed", {
				cause: Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:8080"), {
					code: "ECONNREFUSED",
				}),
			});

			handleError(err);
			const out = stderr();
			expect(out).toContain("connect ECONNREFUSED 127.0.0.1:8080");
			expect(out).toContain(
				"Check your proxy settings (HTTPS_PROXY / HTTP_PROXY)"
			);
		});

		it("explains NODE_USE_ENV_PROXY=1 when HTTPS_PROXY is set without it on remote network errors", () => {
			vi.stubEnv("HTTPS_PROXY", "http://proxy.corp.invalid:8080");
			const err = new TypeError("fetch failed", {
				cause: Object.assign(
					new Error("connect ECONNREFUSED 198.51.100.1:443"),
					{
						code: "ECONNREFUSED",
					}
				),
			});

			handleError(err);
			const out = stderr();
			expect(out).toContain("NODE_USE_ENV_PROXY=1");
		});

		it("does not emit proxy hints for local loopback ECONNREFUSED or local runtime errors when NODE_USE_ENV_PROXY is unset", () => {
			vi.stubEnv("HTTPS_PROXY", "http://proxy.corp.invalid:8080");
			const localRefused = new TypeError("fetch failed", {
				cause: Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:8787"), {
					code: "ECONNREFUSED",
				}),
			});
			handleError(localRefused);
			expect(stderr()).not.toContain("HTTPS_PROXY");
			expect(stderr()).not.toContain("NODE_USE_ENV_PROXY");

			errSpy.mockClear();
			const localRuntimeErr = new ApiError({
				message: "Local persistence path must be a directory: /tmp/file",
				rawResponse: unknownResponse,
				cause: new Error(
					"Local persistence path must be a directory: /tmp/file"
				),
			});
			handleError(localRuntimeErr);
			expect(stderr()).not.toContain("HTTPS_PROXY");
			expect(stderr()).not.toContain("NODE_USE_ENV_PROXY");
		});

		it("redacts tokens and proxy URL credentials in printed error messages even outside DEBUG", () => {
			const token = "t".repeat(48);
			const err = new TypeError("fetch failed", {
				cause: Object.assign(
					new Error(
						`proxy https://alice:supersecret@proxy.corp.invalid:8080 rejected ${token}`
					),
					{ code: "ECONNRESET" }
				),
			});

			handleError(err);
			const unwrapped = stderr().replace(/\n│ /g, " ");
			expect(unwrapped).toContain("https://[REDACTED]@proxy.corp.invalid:8080");
			expect(unwrapped).not.toContain("supersecret");
			expect(unwrapped).not.toContain(token);
		});

		it("handles circular error causes safely", () => {
			const err = new TypeError("fetch failed");
			(err as { cause?: unknown }).cause = err;

			expect(handleError(err)).toBe(err);
			expect(stderr()).toContain("fetch failed");
		});
	});

	describe("unknown error shapes", () => {
		it("renders a generic box and returns the value", () => {
			const weird = { not: "an error" };
			expect(handleError(weird)).toBe(weird);
			expect(stderr()).toContain("An unexpected error occurred");
		});
	});
});
