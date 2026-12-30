/**
 * Tests of the request runtime's handling of redirects: a read follows them, a
 * write is not sent again.
 */
import assert from "node:assert/strict";
import { describe, test, vi } from "vite-plus/test";
import { ApiError } from "../../api/error.js";
import { send } from "../../api/fetch.js";

interface Sent {
	url: string;
	init: RequestInit;
}

function redirectFetcher(status: number, sent: Sent[]) {
	return vi.fn(async (url: string, init?: RequestInit) => {
		sent.push({ url, init: init ?? {} });
		return new Response(null, {
			status,
			headers: { Location: "https://redirected.test/elsewhere" },
		});
	});
}

describe("send and redirects", () => {
	test("sends a write without following a redirect, and fails with its status", async () => {
		const sent: Sent[] = [];
		const fetcher = redirectFetcher(307, sent);

		await assert.rejects(
			send(
				fetcher as unknown as typeof fetch,
				"https://api.test/client/v4/accounts/a/d1/database/db/query",
				{ method: "POST", body: "{}" },
				{}
			),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(error.statusCode, 307);
				assert.match(error.message, /may already have been applied/);
				return true;
			}
		);
		assert.equal(sent.length, 1, "the redirect destination is not sent again");
		assert.equal(sent[0]?.init.redirect, "manual");
	});

	test("fails a write on every redirect status", async () => {
		for (const status of [301, 302, 303, 307, 308]) {
			const sent: Sent[] = [];
			const fetcher = redirectFetcher(status, sent);
			await assert.rejects(
				send(
					fetcher as unknown as typeof fetch,
					"https://api.test/client/v4/zones/z/dns_records",
					{ method: "PUT", body: "{}" },
					{}
				),
				(error: unknown) =>
					error instanceof ApiError && error.statusCode === status
			);
		}
	});

	test("follows a redirect for a read", async () => {
		const sent: Sent[] = [];
		const fetcher = redirectFetcher(307, sent);

		const response = await send(
			fetcher as unknown as typeof fetch,
			"https://api.test/client/v4/zones/z",
			{ method: "GET" },
			{}
		);
		assert.equal(response.status, 307);
		assert.equal(sent[0]?.init.redirect, undefined);
	});

	test("a write that is not redirected is returned as it came", async () => {
		const fetcher = vi.fn(
			async () => new Response('{"success":true}', { status: 200 })
		);
		const response = await send(
			fetcher as unknown as typeof fetch,
			"https://api.test/client/v4/zones/z/dns_records",
			{ method: "POST", body: "{}" },
			{}
		);
		assert.equal(response.status, 200);
	});
});
