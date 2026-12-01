import { writeFileSync } from "node:fs";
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
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

/**
 * Regression coverage for query parameters on body-bypass and typed paths.
 *
 * `cf kv keys put` has a real octet-stream body plus query parameters. It
 * exercises the generator's raw-body branch and verifies that its query bag is
 * appended to the generated URL. `cf workers secrets delete` covers the same
 * query serialization through a typed `client.send` call.
 */
describe("--body workaround forwards query params (network)", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
	};
	const SECRET_URL = `${TEST_BASE_URL}/accounts/test-account/workers/scripts/foo/secrets/my-secret`;
	const KV_URL = `${TEST_BASE_URL}/accounts/test-account/storage/kv/namespaces/ns-1/values/key`;

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
	});

	it("appends query params when a raw body is used", async () => {
		let lastUrl: URL | undefined;
		let body: string | undefined;
		server.use(
			http.put(KV_URL, async ({ request }) => {
				lastUrl = new URL(request.url);
				body = await request.text();
				return HttpResponse.json({ success: true, result: null });
			})
		);

		const { exitCode } = await runCf(
			[
				"kv",
				"keys",
				"put",
				"key",
				"--namespace-id",
				"ns-1",
				"--body",
				"value",
				"--expiration-ttl",
				"60",
				"--quiet",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(lastUrl?.searchParams.get("expiration_ttl")).toBe("60");
		expect(body).toBe("value");
	});

	it("previews the same query and raw body sent by --body", async () => {
		await runCf(
			[
				"kv",
				"keys",
				"put",
				"key",
				"--namespace-id",
				"ns-1",
				"--body",
				"value",
				"--expiration-ttl",
				"60",
				"--dry-run",
			],
			ENV
		);
		const preview = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as {
			query: Record<string, unknown>;
			body: unknown;
			bodyKind: string;
		};
		logSpy.mockClear();

		let requestUrl: URL | undefined;
		let requestBody: string | undefined;
		server.use(
			http.put(KV_URL, async ({ request }) => {
				requestUrl = new URL(request.url);
				requestBody = await request.text();
				return HttpResponse.json({ success: true, result: null });
			})
		);

		await runCf(
			[
				"kv",
				"keys",
				"put",
				"key",
				"--namespace-id",
				"ns-1",
				"--body",
				"value",
				"--expiration-ttl",
				"60",
				"--quiet",
			],
			ENV
		);

		expect(preview.query.expiration_ttl).toBe(
			Number(requestUrl?.searchParams.get("expiration_ttl"))
		);
		expect(preview.bodyKind).toBe("octet-stream");
		expect(preview.body).toBe(requestBody);
	});

	it("appends query params when --file is used for a raw body", async () => {
		writeFileSync("value.txt", "file-value");
		let lastUrl: URL | undefined;
		let body: string | undefined;
		server.use(
			http.put(KV_URL, async ({ request }) => {
				lastUrl = new URL(request.url);
				body = await request.text();
				return HttpResponse.json({ success: true, result: null });
			})
		);

		const { exitCode } = await runCf(
			[
				"kv",
				"keys",
				"put",
				"key",
				"--namespace-id",
				"ns-1",
				"--file",
				"value.txt",
				"--expiration-ttl",
				"60",
				"--quiet",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(body).toBe("file-value");
		expect(lastUrl?.searchParams.get("expiration_ttl")).toBe("60");
	});

	for (const action of ["insert", "upsert"] as const) {
		it(`appends --unparsable-behavior when vectorize vectors ${action} uses --file`, async () => {
			const ndjson = '{"id":"1","values":[0.1]}\n';
			writeFileSync("embeddings.ndjson", ndjson);
			let lastUrl: URL | undefined;
			let body: string | undefined;
			server.use(
				http.post(
					`${TEST_BASE_URL}/accounts/test-account/vectorize/v2/indexes/test-idx/${action}`,
					async ({ request }) => {
						lastUrl = new URL(request.url);
						body = await request.text();
						return HttpResponse.json({
							success: true,
							result: { mutationId: "m-1" },
						});
					}
				)
			);

			const { exitCode } = await runCf(
				[
					"vectorize",
					"vectors",
					action,
					"test-idx",
					"--file",
					"embeddings.ndjson",
					"--unparsable-behavior",
					"discard",
					"--quiet",
				],
				ENV
			);

			expect(exitCode).toBe(0);
			expect(body).toBe(ndjson);
			expect(lastUrl?.searchParams.get("unparsable-behavior")).toBe("discard");
		});
	}

	it("forwards the same query param via the non-body typed path (parity)", async () => {
		// The bodyless command takes the typed path. This pins the same
		// query serialization behavior there.
		let lastUrl: URL | undefined;
		server.use(
			http.delete(SECRET_URL, ({ request }) => {
				lastUrl = new URL(request.url);
				return HttpResponse.json({ success: true, result: null });
			})
		);

		const { exitCode } = await runCf(
			[
				"workers",
				"secrets",
				"delete",
				"my-secret",
				"--worker",
				"foo",
				"--url-encoded",
				"--force",
				"--quiet",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(lastUrl?.searchParams.get("url_encoded")).toBe("true");
	});
});
