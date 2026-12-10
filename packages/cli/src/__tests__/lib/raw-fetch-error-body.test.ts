import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { fetchRawBytes } from "../../lib/raw-fetch.js";

describe("fetchRawBytes error responses", () => {
	let originalFetch: typeof globalThis.fetch;
	let originalApiToken: string | undefined;

	beforeEach(() => {
		originalFetch = globalThis.fetch;
		originalApiToken = process.env.CLOUDFLARE_API_TOKEN;
		process.env.CLOUDFLARE_API_TOKEN = "prod-token";
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		if (originalApiToken === undefined) {
			delete process.env.CLOUDFLARE_API_TOKEN;
		} else {
			process.env.CLOUDFLARE_API_TOKEN = originalApiToken;
		}
	});

	it("keeps a JSON error body on the thrown ApiError", async () => {
		const body = { success: false, errors: [{ code: 10007, message: "gone" }] };
		globalThis.fetch = (async () =>
			new Response(JSON.stringify(body), {
				status: 404,
				headers: { "Content-Type": "application/json" },
			})) as typeof globalThis.fetch;

		await expect(fetchRawBytes("/accounts/abc/anything")).rejects.toMatchObject(
			{ statusCode: 404, body }
		);
	});

	it("reads a JSON error body that starts with a byte order mark", async () => {
		const body = { success: false, errors: [{ code: 10007, message: "gone" }] };
		globalThis.fetch = (async () =>
			new Response(`\uFEFF${JSON.stringify(body)}`, {
				status: 404,
				headers: { "Content-Type": "application/json" },
			})) as typeof globalThis.fetch;

		await expect(fetchRawBytes("/accounts/abc/anything")).rejects.toMatchObject(
			{ statusCode: 404, body }
		);
	});

	it("keeps a plain-text error body on the thrown ApiError", async () => {
		globalThis.fetch = (async () =>
			new Response("nope", {
				status: 500,
				headers: { "Content-Type": "text/plain" },
			})) as typeof globalThis.fetch;

		await expect(fetchRawBytes("/accounts/abc/anything")).rejects.toMatchObject(
			{ statusCode: 500, body: "nope" }
		);
	});
});
