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
import { CliExit } from "../../lib/cli-exit.js";
import {
	handleError,
	MissingCredentialsError,
	writeJsonError,
} from "../../lib/errors.js";
import { ApiError, rawResponse } from "#api";

it.each([
	{
		exit: new CliExit(130, { cancelled: true }),
		record: { kind: "cancelled", message: "Command cancelled" },
	},
	{
		exit: new CliExit(42),
		record: {
			kind: "exit",
			message: "Command exited with code 42",
			exitCode: 42,
		},
	},
	{
		exit: new CliExit(1, { diagnostic: "Missing approval" }),
		record: { kind: "command", message: "Missing approval" },
	},
])(
	"renders a $record.kind failure without an HTTP status",
	({ exit, record }) => {
		const stderr = vi
			.spyOn(process.stderr, "write")
			.mockImplementation(() => true);
		try {
			writeJsonError(exit);
			expect(stderr.mock.calls).toEqual([
				[`\n${JSON.stringify({ error: record })}\n`],
			]);
		} finally {
			stderr.mockRestore();
		}
	}
);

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
 *    hint unless the command suppresses it.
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
		function renderJsonError(error: unknown) {
			const write = vi.spyOn(process.stderr, "write").mockReturnValue(true);
			try {
				writeJsonError(error);
				expect(write).toHaveBeenCalledTimes(1);
				return JSON.parse(String(write.mock.calls[0]?.[0]));
			} finally {
				write.mockRestore();
			}
		}

		it("uses supplementary API text when there is no primary error message", () => {
			const messages = [{ code: 1001, message: "Invalid parameter" }];
			const error = new ApiError({ statusCode: 400, body: { messages } });
			expect(renderJsonError(error).error).toStrictEqual({
				kind: "api",
				status: 400,
				message: "Invalid parameter",
				errors: [],
				messages,
			});
		});

		it.each([
			["12", 12000],
			["0", 0],
			["12 seconds", undefined],
			[null, undefined],
		])(
			"emits a JSON/NDJSON 429 record for Retry-After %s",
			(retryAfter, retryAfterMs) => {
				const headers = new Headers({
					"cf-ray": "ray-id",
					"x-request-id": "request-id",
					Ratelimit: '"default";r=0;t=12',
					"Ratelimit-Policy": '"default";q=100;w=60',
				});
				if (retryAfter !== null) {
					headers.set("Retry-After", retryAfter);
				}
				const error = new ApiError({
					statusCode: 429,
					body: {
						errors: [{ code: 10000, message: "Limited" }],
						messages: ["Try again"],
					},
					rawResponse: {
						status: 429,
						statusText: "",
						url: "",
						headers,
						redirected: false,
						type: "basic",
						attempts: 3,
					},
				});
				expect(renderJsonError(error).error).toStrictEqual({
					kind: "api",
					message: "Limited",
					status: 429,
					errors: [{ code: 10000, message: "Limited" }],
					messages: [{ message: "Try again" }],
					...(retryAfter !== null ? { retryAfter } : {}),
					...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
					rateLimit: '"default";r=0;t=12',
					rateLimitPolicy: '"default";q=100;w=60',
					requestId: "request-id",
					cfRay: "ray-id",
					attempts: 3,
				});
			}
		);

		it("keeps a bounded, redacted text diagnostic in the 429 record", () => {
			const text = "Over quota. ".repeat(50);
			const token = "a".repeat(40);
			const error = new ApiError({
				statusCode: 429,
				body: `  Limit for ${token}.\n${text}  `,
			});
			expect(renderJsonError(error).error).toStrictEqual({
				kind: "api",
				status: 429,
				errors: [],
				messages: [],
				message: `Limit for [REDACTED].\n${text}`.slice(0, 512),
			});
		});

		it("falls back to the ApiError message when no body is available", () => {
			const error = new ApiError({ statusCode: 429 });
			expect(renderJsonError(error).error).toMatchObject({
				message: "Status code: 429",
			});
		});

		it("includes the deploy library's retry delay in the JSON record", () => {
			const error = new WorkersUtilsAPIError({
				text: "Limited",
				telemetryMessage: "Rate limited",
				status: 429,
				retryAfterMs: 1200,
			});
			expect(renderJsonError(error).error).toMatchObject({
				kind: "api",
				status: 429,
				retryAfterMs: 1200,
			});
		});

		it.each([
			[
				new ApiError({
					statusCode: 429,
					rawResponse: rawResponse(
						new Response(null, { status: 429, headers: { "Retry-After": "1" } })
					),
				}),
				"Retry after 1 second.",
			],
			[
				new WorkersUtilsAPIError({
					text: "Limited",
					telemetryMessage: "Rate limited",
					status: 429,
					retryAfterMs: 1200,
				}),
				"Retry after 2 seconds.",
			],
		])("shows an interactive 429 hint for %s", (error, expected) => {
			const tty = Object.getOwnPropertyDescriptor(process.stderr, "isTTY");
			Object.defineProperty(process.stderr, "isTTY", {
				configurable: true,
				value: true,
			});
			try {
				handleError(error);
				expect(stderr()).toContain(expected);
			} finally {
				if (tty) {
					Object.defineProperty(process.stderr, "isTTY", tty);
				} else {
					Reflect.deleteProperty(process.stderr, "isTTY");
				}
			}
		});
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

		it.each([400, 429])(
			"keeps detail out of structured %i errors",
			(statusCode) => {
				const error = new ApiError({
					statusCode,
					body: {
						errors: [{ message: "Request failed", detail: "Extra context" }],
						messages: [{ detail: "More context" }],
					},
				});
				expect(renderJsonError(error).error).toStrictEqual({
					kind: "api",
					status: statusCode,
					message: "Request failed",
					errors: [{ message: "Request failed" }],
					messages: [],
				});
			}
		);

		it("renders distinct API error detail after the message", () => {
			const detail = "Pre-flight check failed: Receiver returned HTTP 401";
			handleError(
				new ApiError({
					statusCode: 400,
					body: { errors: [{ message: "Bad Request", detail }] },
				})
			);
			const out = stderr();
			expect(out).toContain("[error] Bad Request");
			expect(out).toContain(detail);
			expect(out.indexOf(detail)).toBeGreaterThan(
				out.indexOf("[error] Bad Request")
			);
			expect(out.indexOf("400 Bad Request")).toBeGreaterThan(
				out.indexOf(detail)
			);
		});

		it.each([" Invalid destination ", "\n\r", null, { message: "not text" }])(
			"ignores duplicate, blank, or malformed error detail (%j)",
			(detail) => {
				handleError(
					new ApiError({
						statusCode: 400,
						body: { errors: [{ message: "Invalid destination", detail }] },
					})
				);
				expect(stderr().match(/Invalid destination/g)).toHaveLength(1);
				expect(stderr()).not.toContain("not text");
			}
		);

		it("uses sanitized detail when the error has no message", () => {
			handleError(
				new ApiError({
					statusCode: 400,
					body: {
						errors: [{ detail: "\u001b[31mReceiver returned HTTP 401\r" }],
					},
				})
			);
			expect(stderr()).toContain("[error] Receiver returned HTTP 401");
			expect(stderr()).not.toContain("\u001b");
			expect(stderr()).not.toContain("\r");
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

		it("keeps the 403 hint for the same code outside Worker uploads", () => {
			const error = new WorkersUtilsAPIError({
				text: "A request to the Cloudflare API failed.",
				status: 403,
				notes: [{ text: "Quota exceeded" }],
				telemetryMessage: false,
			});
			error.code = 10037;
			handleError(error);
			expect(stderr()).toContain("Check your API token permissions");
			expect(renderJsonError(error).error.hint).toBe(
				"Check your API token permissions"
			);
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

		it("redacts token-shaped strings from the stack under DEBUG", () => {
			vi.stubEnv("DEBUG", "1");
			const err = new Error("auth failed");
			// 40+ char token-shaped substring embedded in the stack.
			const token = "a".repeat(48);
			err.stack = `Error: auth failed\n    at leak (${token})`;
			handleError(err);
			const out = stderr();
			expect(out).toContain("[REDACTED]");
			expect(out).not.toContain(token);
			vi.unstubAllEnvs();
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
