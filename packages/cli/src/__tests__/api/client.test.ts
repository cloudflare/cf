/**
 * Tests of the runtime library, `#api`, that commands send their requests
 * through.
 */
import assert from "node:assert/strict";
import { describe, test } from "vite-plus/test";
import {
	ApiError,
	ApiTimeoutError,
	Client,
	type ClientOptions,
	messageWithCauses,
	type Operation,
	path,
	getResultInfo,
} from "../../api/index.js";

interface Sent {
	url: string;
	init: RequestInit;
}

/** The first request of `sent`. */
function first(sent: Sent[]): Sent {
	const request = sent[0];
	assert.ok(request, "no request was sent");
	return request;
}

function client(
	respond: (url: string, init: RequestInit) => Response | Promise<Response>,
	options: Partial<ClientOptions> = {}
): { client: Client; sent: Sent[] } {
	const sent: Sent[] = [];
	const fetcher = async (
		input: RequestInfo | URL,
		init?: RequestInit
	): Promise<Response> => {
		const url =
			typeof input === "string"
				? input
				: input instanceof URL
					? input.href
					: input.url;
		sent.push({ url, init: init ?? {} });
		return respond(url, init ?? {});
	};
	return {
		client: new Client({
			baseUrl: "https://api.test/client/v4",
			auth: async () => ({ headers: { Authorization: "Bearer t" } }),
			maxRetries: 0,
			fetch: fetcher as typeof fetch,
			...options,
		}),
		sent,
	};
}

function json(
	body: unknown,
	status = 200,
	headers: Record<string, string> = {}
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", ...headers },
	});
}

function sentHeaders(sent: Sent): Record<string, string> {
	return Object.fromEntries(new Headers(sent.init.headers).entries());
}

/** The path of `/a/{id}`. */
function idPath(request: Record<string, unknown>): string {
	return path`/a/${request.id}`;
}

describe("path", () => {
	test("encodes each substituted value as a path segment", () => {
		assert.equal(
			path`/a/${"x/y z"}/b/${7}/c/${null}/d/${undefined}`,
			"/a/x%2Fy%20z/b/7/c/null/d/undefined"
		);
		assert.equal(path`/a`, "/a");
	});
});

describe("send", () => {
	test("encodes path parameters and orders the query", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: { id: 1 } })
		);
		const op: Operation = {
			method: "GET",
			path: (request) =>
				path`/accounts/${request.account_id}/keys/${request.key}`,
			query: ["b", "a", "fields", "since"],
			joined: ["fields"],
		};
		const result = await c.send(op, {
			account_id: "acc",
			key: "a/b c",
			a: ["x", "y"],
			b: undefined,
			fields: ["f1", "f2"],
			since: 5,
			extra: "ignored",
		});
		assert.deepEqual(result, { id: 1 });
		assert.equal(
			first(sent).url,
			"https://api.test/client/v4/accounts/acc/keys/a%2Fb%20c?a=x&a=y&fields=f1,f2&since=5"
		);
		assert.equal(first(sent).init.method, "GET");
		assert.equal(first(sent).init.body, undefined);
		assert.deepEqual(sentHeaders(first(sent)), {
			accept: "*/*",
			authorization: "Bearer t",
		});
	});

	test("sends the body as it is, with its constants", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: null })
		);
		await c.send(
			{
				method: "POST",
				path: idPath,
				query: ["q"],
				body: "json",
				constants: { kind: "x" },
			},
			// A body field named like a parameter is the body's.
			{ id: "1", q: "v", body: { name: "n", kind: "y", id: "2" } }
		);
		assert.equal(first(sent).url, "https://api.test/client/v4/a/1?q=v");
		assert.equal(first(sent).init.body, '{"name":"n","kind":"x","id":"2"}');
		assert.equal(sentHeaders(first(sent))["content-type"], "application/json");
	});

	test("sends an empty body", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: null })
		);
		await c.send(
			{
				method: "POST",
				path: idPath,
				body: "json",
				contentType: "application/scim+json",
			},
			{ id: "1", body: {} }
		);
		assert.equal(first(sent).init.body, "{}");
		assert.equal(
			sentHeaders(first(sent))["content-type"],
			"application/scim+json"
		);
	});

	test("sends a body that is not an object as it is", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: [1] })
		);
		const result = await c.send(
			{
				method: "PUT",
				path: () => "/a",
				body: "json",
				constants: { kind: "x" },
			},
			{ body: [{ id: 1 }], x: 1 }
		);
		assert.equal(first(sent).init.body, '[{"id":1}]');
		assert.deepEqual(result, { result: [1], result_info: undefined });
	});

	test.each([undefined, { cursor: "next-page", total_count: 101 }])(
		"retains object response metadata without changing the payload (%j)",
		async (info) => {
			const payload = { items: [{ id: "one" }] };
			const { client: c } = client(() =>
				json({ success: true, result: payload, result_info: info })
			);
			const result = await c.send({ method: "GET", path: () => "/a" });
			assert.deepEqual(result, payload);
			assert.equal(JSON.stringify(result), JSON.stringify(payload));
			assert.deepEqual(getResultInfo(result), info);
		}
	);

	test("retains list response metadata", async () => {
		const payload = [{ id: "one" }];
		const info = { cursor: "next-page", page: 1, total_count: 101 };
		const { client: c } = client(() =>
			json({ success: true, result: payload, result_info: info })
		);
		assert.deepEqual(await c.send({ method: "GET", path: () => "/a" }), {
			result: payload,
			result_info: info,
		});
	});

	test("sends no body for a missing one", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: null })
		);
		await c.send({ method: "PUT", path: () => "/a", body: "json" }, {});
		assert.equal(first(sent).init.body, undefined);
		assert.equal(sentHeaders(first(sent))["content-type"], undefined);
	});

	test("sends a form body", async () => {
		const { client: c, sent } = client(() =>
			json({ success: true, result: null })
		);
		await c.send(
			{
				method: "POST",
				path: idPath,
				pathParams: ["id"],
				query: ["q"],
				body: "form",
			},
			{ id: "1", q: "v", name: "n", meta: { a: 1 } }
		);
		const form = first(sent).init.body;
		assert.ok(form instanceof FormData);
		// The fields the path and query take are left out of the form.
		assert.deepEqual(
			[...form.entries()],
			[
				["name", "n"],
				["meta", '{"a":1}'],
			]
		);
		assert.equal(first(sent).url, "https://api.test/client/v4/a/1?q=v");
		assert.equal(sentHeaders(first(sent))["content-type"], undefined);
	});

	test("merges headers, later ones winning", async () => {
		const { client: c, sent } = client(() => json({}), {
			headers: { "User-Agent": "cf", authorization: "x" },
		});
		await c.send(
			{ method: "GET", path: () => "/a" },
			{},
			{ headers: { "X-Extra": "1" } }
		);
		assert.deepEqual(sentHeaders(first(sent)), {
			accept: "*/*",
			authorization: "x",
			"user-agent": "cf",
			"x-extra": "1",
		});
	});

	test("reads responses", async () => {
		const text = client(() => new Response("hello"));
		assert.equal(
			await text.client.send({
				method: "GET",
				path: () => "/a",
				response: "text",
			}),
			"hello"
		);
		assert.equal(sentHeaders(first(text.sent))["accept"], "text/plain");

		const none = client(() => json({ success: true, result: { a: 1 } }));
		assert.equal(
			await none.client.send({
				method: "GET",
				path: () => "/a",
				response: false,
			}),
			undefined
		);

		const empty = client(() => new Response(""));
		assert.equal(
			await empty.client.send({ method: "GET", path: () => "/a" }),
			undefined
		);

		const plain = client(() => json({ a: 1 }));
		assert.deepEqual(
			await plain.client.send({ method: "GET", path: () => "/a" }),
			{
				a: 1,
			}
		);

		const nonJson = client(() => new Response("<html>", { status: 201 }));
		assert.deepEqual(
			await nonJson.client.send({ method: "GET", path: () => "/a" }),
			{
				ok: false,
				error: { reason: "non-json", statusCode: 201, rawBody: "<html>" },
			}
		);

		const binary = client(() => new Response("bytes"));
		const body = (await binary.client.send({
			method: "GET",
			path: () => "/a",
			response: "binary-response",
		})) as {
			bodyUsed: boolean;
			arrayBuffer(): Promise<ArrayBuffer>;
		};
		assert.equal(JSON.stringify(body), '{"bodyUsed":false}');
		assert.equal(new TextDecoder().decode(await body.arrayBuffer()), "bytes");
	});

	test("throws an envelope's errors", async () => {
		const body = {
			success: false,
			errors: [{ message: "a" }, "b"],
			messages: [{ code: 1001, message: "More detail" }],
			result: null,
		};
		const { client: c } = client(() =>
			json(body, 200, { "x-request-id": "r" })
		);
		await assert.rejects(
			c.send({ method: "GET", path: () => "/a" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(error.message, "a, b");
				assert.equal(error.statusCode, undefined);
				assert.deepEqual(error.body, body);
				assert.equal(error.rawResponse?.status, 200);
				assert.equal(error.requestId, "r");
				return true;
			}
		);
	});

	test("throws status errors", async () => {
		const body = { success: false, errors: [{ code: 7, message: "bad" }] };
		const { client: c } = client(() =>
			json(body, 400, { "x-request-id": "r" })
		);
		await assert.rejects(
			c.send({
				method: "GET",
				path: () => "/a",
				errors: { "400": "BadRequestError" },
			}),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(error.name, "BadRequestError");
				assert.equal(error.statusCode, 400);
				assert.deepEqual(error.body, body);
				assert.equal(error.requestId, "r");
				assert.equal(
					error.message,
					`BadRequestError\nStatus code: 400\nBody: ${JSON.stringify(body, null, 2)}`
				);
				return true;
			}
		);
		const plain = client(
			() =>
				new Response("nope", {
					status: 404,
					headers: { "content-type": "text/plain" },
				})
		);
		await assert.rejects(
			plain.client.send({ method: "GET", path: () => "/a" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(error.message, 'Status code: 404\nBody: "nope"');
				return true;
			}
		);
	});

	test("preserves error details and status without a content-type header", async () => {
		const body = {
			success: false,
			errors: [{ code: 7, message: "Invalid input" }],
			messages: [{ code: 1001, message: "More detail" }],
		};
		const { client: c } = client(() => {
			const response = json(body, 400);
			response.headers.delete("content-type");
			return response;
		});
		await assert.rejects(
			c.send({ method: "GET", path: () => "/a" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(error.statusCode, 400);
				assert.deepEqual(error.body, body);
				return true;
			}
		);
	});

	test("times out", async () => {
		const { client: c } = client(
			(_, init) =>
				new Promise((_resolve, reject) => {
					init.signal?.addEventListener("abort", () =>
						reject(init.signal?.reason)
					);
				}),
			{ timeoutInSeconds: 0.01 }
		);
		await assert.rejects(
			c.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiTimeoutError);
				assert.equal(error.message, "Timeout exceeded when calling GET /a/1.");
				return true;
			}
		);
	});

	test("reports the cause of a network failure", async () => {
		const { client: c } = client(() => {
			throw new TypeError("fetch failed", {
				cause: Object.assign(new Error("getaddrinfo ENOTFOUND api.test"), {
					code: "ENOTFOUND",
				}),
			});
		});
		await assert.rejects(
			c.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(
					error.message,
					"fetch failed: getaddrinfo ENOTFOUND api.test"
				);
				return true;
			}
		);
	});

	test("includes TLS error codes absent from the cause message", async () => {
		const { client: c } = client(() => {
			throw new TypeError("fetch failed", {
				cause: Object.assign(
					new Error("unable to get local issuer certificate"),
					{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
				),
			});
		});
		await assert.rejects(
			c.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(
					error.message,
					"fetch failed: unable to get local issuer certificate (UNABLE_TO_GET_ISSUER_CERT_LOCALLY)"
				);
				return true;
			}
		);
	});

	test("reports each address of a dual-stack AggregateError", async () => {
		const { client: c } = client(() => {
			throw new TypeError("fetch failed", {
				cause: new AggregateError([
					new Error("connect ECONNREFUSED ::1:59999"),
					new Error("connect ECONNREFUSED 127.0.0.1:59999"),
				]),
			});
		});
		await assert.rejects(
			c.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiError);
				assert.equal(
					error.message,
					"fetch failed: connect ECONNREFUSED ::1:59999, connect ECONNREFUSED 127.0.0.1:59999"
				);
				return true;
			}
		);
	});

	test("classifies TimeoutError and nested TimeoutError as ApiTimeoutError", async () => {
		const { client: direct } = client(() => {
			throw new DOMException("The operation timed out.", "TimeoutError");
		});
		await assert.rejects(
			direct.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiTimeoutError);
				assert.equal(error.message, "Timeout exceeded when calling GET /a/1.");
				return true;
			}
		);

		const { client: nested } = client(() => {
			throw new TypeError("terminated", {
				cause: new DOMException("The operation timed out.", "TimeoutError"),
			});
		});
		await assert.rejects(
			nested.send({ method: "GET", path: idPath }, { id: "1" }),
			(error: unknown) => {
				assert.ok(error instanceof ApiTimeoutError);
				assert.equal(error.message, "Timeout exceeded when calling GET /a/1.");
				return true;
			}
		);
	});

	test("messageWithCauses handles cyclic AggregateError, single-line joining, no duplicate code, and non-clause substrings", () => {
		const cyclic = new AggregateError([]);
		cyclic.errors.push(
			cyclic,
			Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:443"), {
				code: "ECONNREFUSED",
			})
		);
		assert.equal(
			messageWithCauses(new TypeError("fetch failed", { cause: cyclic })),
			"fetch failed: connect ECONNREFUSED 127.0.0.1:443"
		);

		const tlsCause = Object.assign(
			new Error("unable to get local issuer certificate"),
			{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
		);
		const authUnreachable = new Error(
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY).",
			{ cause: new TypeError("fetch failed", { cause: tlsCause }) }
		);
		const formattedAuth = messageWithCauses(authUnreachable);
		assert.equal(
			formattedAuth,
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Cause: unable to get local issuer certificate"
		);
		assert.equal(formattedAuth.includes("\n"), false);

		const substringCollision = new Error("Request to /timeout failed", {
			cause: new Error("timeout"),
		});
		assert.equal(
			messageWithCauses(substringCollision),
			"Request to /timeout failed: timeout"
		);
	});

	test("retries", async () => {
		let calls = 0;
		const { client: c } = client(
			() => {
				calls++;
				return calls === 1
					? new Response("", { status: 503, headers: { "retry-after": "0" } })
					: json({ ok: 1 });
			},
			{ maxRetries: 1 }
		);
		const started = Date.now();
		assert.deepEqual(await c.send({ method: "GET", path: () => "/a" }), {
			ok: 1,
		});
		assert.equal(calls, 2);
		assert.ok(Date.now() - started >= 0);
	});
});

describe("fetch", () => {
	test("resolves the path and merges headers", async () => {
		const { client: c, sent } = client(() => json({}), {
			headers: { "User-Agent": "cf" },
		});
		await c.fetch("/accounts/1?x=1", {
			method: "POST",
			headers: { "Content-Type": "text/plain" },
			body: "b",
		});
		assert.equal(
			first(sent).url,
			"https://api.test/client/v4/accounts/1%3Fx=1"
		);
		assert.equal(first(sent).init.method, "POST");
		assert.equal(first(sent).init.body, "b");
		assert.deepEqual(first(sent).init.headers, {
			"user-agent": "cf",
			authorization: "Bearer t",
			"content-type": "text/plain",
		});
	});

	test("keeps absolute URLs", async () => {
		const { client: c, sent } = client(() => json({}));
		await c.fetch("https://api.test/client/v4/a?b=1");
		assert.equal(first(sent).url, "https://api.test/client/v4/a?b=1");
		assert.equal(first(sent).init.method, "GET");
	});
});
