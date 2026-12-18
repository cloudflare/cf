import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import {
	createCloudflareClientWithToken,
	createCommandClient,
	requestApi,
} from "../../lib/auth.js";
import * as oauth from "../../lib/oauth/index.js";
import { ApiError, getResultInfo } from "#api";
import listAccounts from "#operations/accounts/list.js";

describe("createCommandClient", () => {
	let originalApiToken: string | undefined;
	let originalHome: string | undefined;
	let originalXdgConfigHome: string | undefined;

	beforeEach(() => {
		originalApiToken = process.env.CLOUDFLARE_API_TOKEN;
		originalHome = process.env.HOME;
		originalXdgConfigHome = process.env.XDG_CONFIG_HOME;
		// Clear every token source so the production path has nothing to fall
		// back on. The OAuth token reader resolves cf's XDG config directory
		// lazily in `@cloudflare/workers-auth/cf`, so pointing both HOME and
		// XDG_CONFIG_HOME at a definitely-empty path guarantees it misses.
		delete process.env.CLOUDFLARE_API_TOKEN;
		process.env.HOME = "/nonexistent-home-for-tests";
		process.env.XDG_CONFIG_HOME = "/nonexistent-home-for-tests/.config";
	});

	afterEach(() => {
		if (originalApiToken === undefined) {
			delete process.env.CLOUDFLARE_API_TOKEN;
		} else {
			process.env.CLOUDFLARE_API_TOKEN = originalApiToken;
		}
		if (originalHome === undefined) {
			delete process.env.HOME;
		} else {
			process.env.HOME = originalHome;
		}
		if (originalXdgConfigHome === undefined) {
			delete process.env.XDG_CONFIG_HOME;
		} else {
			process.env.XDG_CONFIG_HOME = originalXdgConfigHome;
		}
	});

	describe("production mode", () => {
		it("throws when no auth token is available", async () => {
			await expect(createCommandClient({})).rejects.toThrow(
				/No authentication token found/
			);
		});

		it("logs a dry run in only when it sends a request", async () => {
			const client = await createCommandClient({ dryRun: true });
			await expect(client.send(listAccounts)).rejects.toThrow(
				/No authentication token found/
			);
		});

		it("refuses to log a dry run in with --temporary-account", async () => {
			const requested = vi
				.spyOn(oauth, "isTemporaryAccountRequested")
				.mockReturnValue(true);
			const token = vi.spyOn(oauth, "getValidToken");
			try {
				const client = await createCommandClient({ dryRun: true });
				await expect(client.send(listAccounts)).rejects.toThrow(
					"This command's dry run cannot be used with --temporary-account."
				);
				expect(token).not.toHaveBeenCalled();
			} finally {
				token.mockRestore();
				requested.mockRestore();
			}
		});

		it("succeeds when CLOUDFLARE_API_TOKEN is set", async () => {
			process.env.CLOUDFLARE_API_TOKEN = "test-token";
			const client = await createCommandClient({});
			expect(client).toBeDefined();
		});

		it("uses refreshed OAuth credentials for subsequent requests", async () => {
			const token = vi
				.spyOn(oauth, "getValidToken")
				.mockResolvedValue("initial-oauth-token");
			const authorization: (string | null)[] = [];
			const fetch = vi
				.spyOn(globalThis, "fetch")
				.mockImplementation(async (_input, init) => {
					authorization.push(new Headers(init?.headers).get("authorization"));
					return new Response(JSON.stringify({ success: true, result: [] }), {
						headers: { "content-type": "application/json" },
					});
				});
			try {
				const client = await createCommandClient({});
				await client.send(listAccounts);
				token.mockResolvedValue("refreshed-oauth-token");
				await client.send(listAccounts);
				expect(authorization).toEqual([
					"Bearer initial-oauth-token",
					"Bearer refreshed-oauth-token",
				]);
			} finally {
				fetch.mockRestore();
				token.mockRestore();
			}
		});

		it("throws on a success:false envelope even without API errors", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () =>
					new Response(JSON.stringify({ success: false }), {
						headers: { "content-type": "application/json" },
					}),
			});

			const request = requestApi(client, "GET", "/zones");
			await expect(request).rejects.toBeInstanceOf(ApiError);
			await expect(request).rejects.toThrow("API error: unknown error");
			await expect(request).rejects.toMatchObject({ statusCode: 200 });
		});

		it("throws ApiError for non-OK responses", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () =>
					new Response(
						JSON.stringify({
							success: false,
							errors: [{ code: 10000, message: "bad request" }],
						}),
						{ status: 400, headers: { "content-type": "application/json" } }
					),
			});

			const request = requestApi(client, "GET", "/zones");
			await expect(request).rejects.toBeInstanceOf(ApiError);
			await expect(request).rejects.toMatchObject({ statusCode: 400 });
		});

		it("turns network failures into plain request errors", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () => {
					throw new Error("socket closed");
				},
			});

			await expect(requestApi(client, "GET", "/zones")).rejects.toThrow(
				"Request failed: socket closed"
			);
		});

		it("turns aborts into timeout errors", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () => {
					const error = new Error("aborted");
					error.name = "AbortError";
					throw error;
				},
			});

			await expect(
				requestApi(client, "GET", "/zones", { timeout: 1234 })
			).rejects.toThrow("Request timed out after 1234ms");
		});

		it("turns the SDK's string timeout into an actionable error", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async (_url, init) =>
					new Promise<Response>((_resolve, reject) => {
						init?.signal?.addEventListener(
							"abort",
							() => reject(init.signal?.reason),
							{ once: true }
						);
					}),
			});

			await expect(
				requestApi(
					client,
					"PUT",
					"/accounts/test/r2/buckets/test/objects/test",
					{
						body: Buffer.from("data"),
						timeout: 10,
					}
				)
			).rejects.toThrow("Request timed out after 10ms");
		});

		it("reports the configured client timeout for uploads", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				timeout: 10,
				fetch: async (_url, init) =>
					new Promise<Response>((_resolve, reject) => {
						init?.signal?.addEventListener(
							"abort",
							() => reject(init.signal?.reason),
							{ once: true }
						);
					}),
			});
			await expect(
				requestApi(client, "PUT", "/upload", {
					body: Buffer.from("data"),
				})
			).rejects.toThrow("Request timed out after 10ms");
		});

		it("lets JSON requests finish after a 50-second operation", async () => {
			vi.useFakeTimers();
			let startRequest: () => void = () => {
				throw new Error("Request did not start");
			};
			const started = new Promise<void>((resolve) => {
				startRequest = resolve;
			});
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				fetch: async (_url, init) => {
					startRequest();
					return new Promise<Response>((resolve, reject) => {
						const timer = setTimeout(
							() => resolve(new Response(null, { status: 204 })),
							50_000
						);
						init?.signal?.addEventListener(
							"abort",
							() => {
								clearTimeout(timer);
								reject(init.signal?.reason);
							},
							{ once: true }
						);
					});
				},
			});

			try {
				const request = requestApi(client, "POST", "/capture", {
					body: { duration_ms: 50_000 },
				});
				// oxlint-disable-next-line vitest/valid-expect -- attached before driving the run, awaited below
				const result = expect(request).resolves.toBeNull();
				await started;
				await vi.advanceTimersByTimeAsync(50_000);
				await result;
			} finally {
				vi.useRealTimers();
			}
		});

		it("lets binary uploads continue past the standard API deadline", async () => {
			vi.useFakeTimers();
			let startRequest: () => void = () => {
				throw new Error("Request did not start");
			};
			const started = new Promise<void>((resolve) => {
				startRequest = resolve;
			});
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async (_url, init) => {
					startRequest();
					return new Promise<Response>((resolve, reject) => {
						const timer = setTimeout(
							() => resolve(new Response(null, { status: 204 })),
							61_000
						);
						init?.signal?.addEventListener(
							"abort",
							() => {
								clearTimeout(timer);
								reject(init.signal?.reason);
							},
							{ once: true }
						);
					});
				},
			});

			try {
				const request = requestApi(
					client,
					"PUT",
					"/accounts/test/r2/buckets/test/objects/test",
					{ body: Buffer.from("data") }
				);
				await started;
				await vi.advanceTimersByTimeAsync(61_000);
				await expect(request).resolves.toBeNull();
			} finally {
				vi.useRealTimers();
			}
		});

		it("returns null for 204 responses and empty response bodies", async () => {
			const noContent = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () => new Response(null, { status: 204 }),
			});
			await expect(
				requestApi(noContent, "DELETE", "/zones/zone-id")
			).resolves.toBeNull();

			const emptyBody = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () => new Response("", { status: 200 }),
			});
			await expect(requestApi(emptyBody, "GET", "/zones")).resolves.toBeNull();
		});

		it.each([
			{ result: [{ id: "one" }], result_info: { cursor: "next-page" } },
			{ result: { buckets: [] }, result_info: { cursor: "next-page" } },
			{ result: { buckets: [] } },
		])(
			"retains passthrough metadata without changing the payload (%j)",
			async (body) => {
				const client = createCloudflareClientWithToken({
					apiToken: "test-token",
					baseURL: "https://api.test/client/v4",
					fetch: async () => Response.json({ success: true, ...body }),
				});
				const result = await requestApi(client, "GET", "/list");
				expect(result).toEqual(body.result);
				expect(JSON.stringify(result)).toBe(JSON.stringify(body.result));
				expect(getResultInfo(result)).toEqual(body.result_info);
			}
		);

		it("reports successful passthrough warnings even with a null result", async () => {
			const onSuccessMessages = vi.fn();
			const messages = [{ message: "Changes take time to propagate" }];
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				onSuccessMessages,
				fetch: async () =>
					Response.json({ success: true, result: null, messages }),
			});
			await expect(
				requestApi(client, "DELETE", "/zones/zone-id")
			).resolves.toBeNull();
			expect(onSuccessMessages).toHaveBeenCalledExactlyOnceWith(messages);
		});

		it("preserves non-JSON response bytes when requested", async () => {
			const bytes = Uint8Array.from([0, 255, 128, 65]);
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () =>
					new Response(bytes, {
						headers: { "content-type": "audio/wav" },
					}),
			});

			await expect(
				requestApi<Buffer>(client, "POST", "/ai/run/model", {
					preserveNonJsonBytes: true,
				})
			).resolves.toEqual(Buffer.from(bytes));
		});

		it("refuses to send authenticated requests to a foreign origin", async () => {
			const client = createCloudflareClientWithToken({
				apiToken: "test-token",
				baseURL: "https://api.test/client/v4",
				fetch: async () => {
					throw new Error("fetch must not run for a foreign-origin path");
				},
			});

			await expect(
				requestApi(client, "GET", "https://evil.example.com/steal")
			).rejects.toThrow(
				"Refusing to send an authenticated request to https://evil.example.com"
			);
		});
	});

	describe("login scope validation", () => {
		it("names individual invalid scopes in the error message", async () => {
			await expect(
				oauth.login({ scopes: ["invalid_scope_1"] })
			).rejects.toThrow("Invalid cf OAuth scope(s): invalid_scope_1.");
		});

		it("names multiple invalid scopes comma-separated", async () => {
			await expect(
				oauth.login({
					scopes: ["bad_scope_a", "workers:write", "bad_scope_b"],
				})
			).rejects.toThrow("Invalid cf OAuth scope(s): bad_scope_a, bad_scope_b.");
		});
	});
});
