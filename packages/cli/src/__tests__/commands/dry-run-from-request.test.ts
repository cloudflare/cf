import { mkdirSync, writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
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
 * A dry run takes the command's real code path and prints the request it
 * would send. Each case runs the command twice: for real, against MSW, and
 * with `--dry-run`, with no handler, so any request fails the test. The
 * preview must describe the request MSW received.
 */
describe("dry runs preview the request the command sends", () => {
	runInTempDir();
	setupMsw();

	// stdout as written: the shared stream helper normalizes backslashes,
	// which would break escaped JSON.
	let stdout = "";
	const output = {
		getAndClearOut: () => {
			const value = stdout;
			stdout = "";
			return value;
		},
	};
	beforeEach(() => {
		stdout = "";
		vi.spyOn(console, "log").mockImplementation((value: unknown) => {
			stdout += `${String(value)}\n`;
		});
		vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
			stdout += String(chunk);
			return true;
		});
		vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DO_NOT_TRACK: "1",
	};
	const ZONE = "023e105f4ecef8ad9ca31a8372d0c353";

	/** The parts of a preview that describe the request, read from the wire. */
	async function describeSent(request: Request): Promise<{
		method: string;
		url: string;
		query?: Record<string, string>;
		bodyKind: string;
		body?: unknown;
	}> {
		const url = new URL(request.url);
		const sent = {
			method: request.method,
			url: `${url.origin}${url.pathname}`,
			...(url.search === ""
				? {}
				: { query: Object.fromEntries(url.searchParams) }),
		};
		const contentType = request.headers.get("content-type") ?? "";
		if (contentType.startsWith("multipart/form-data")) {
			const fields: Record<string, unknown> = {};
			for (const [name, value] of await request.formData()) {
				// Files are previewed by path; these tests keep them in the cwd.
				fields[name] =
					typeof value === "string"
						? value
						: `<${value.name} (${value.size} bytes)>`;
			}
			return { ...sent, bodyKind: "multipart", body: fields };
		}
		if (/^[^;]*[/+]json\s*(;|$)/i.test(contentType)) {
			return { ...sent, bodyKind: "json", body: await request.json() };
		}
		const text = await request.text();
		return text === ""
			? { ...sent, bodyKind: "none" }
			: { ...sent, bodyKind: "octet-stream", body: text };
	}

	async function sendAndPreview(args: string[], env = ENV) {
		let sent: Awaited<ReturnType<typeof describeSent>> | undefined;
		server.use(
			http.all(`${TEST_BASE_URL}/*`, async ({ request }) => {
				sent = await describeSent(request);
				return HttpResponse.json({ success: true, result: {} });
			})
		);
		expect(await runCf([...args, "--quiet"], env)).toEqual({ exitCode: 0 });
		if (sent === undefined) {
			throw new Error("The command sent no request");
		}
		server.resetHandlers();
		output.getAndClearOut();

		expect(await runCf([...args, "--dry-run"], env)).toEqual({ exitCode: 0 });
		const preview = JSON.parse(output.getAndClearOut()) as Record<
			string,
			unknown
		>;
		return { preview, sent };
	}

	it("cf images create shows a --file part by its path and size", async () => {
		mkdirSync("pics");
		writeFileSync("pics/photo.png", "not really a png");
		const { preview, sent } = await sendAndPreview([
			"images",
			"create",
			"--file",
			"pics/photo.png",
			"--id",
			"custom",
		]);

		expect(preview.body).toEqual({
			file: "<pics/photo.png (16 bytes)>",
			id: "custom",
		});
		// The request sends the file under its name.
		expect(sent.body).toEqual({
			file: "<photo.png (16 bytes)>",
			id: "custom",
		});
	});

	it("cf kv keys put sends --body as the value field with --metadata", async () => {
		const { preview, sent } = await sendAndPreview([
			"kv",
			"keys",
			"put",
			"greeting",
			"--namespace-id",
			"ns",
			"--body",
			"hello",
			"--metadata",
			'{"a":1}',
		]);

		expect(preview).toEqual({
			command: "cf kv keys put",
			method: "PUT",
			url: `${TEST_BASE_URL}/accounts/test-account/storage/kv/namespaces/ns/values/greeting`,
			pathParams: { "namespace-id": "ns", "key-name": "greeting" },
			bodyKind: "multipart",
			body: { value: "hello", metadata: '{"a":1}' },
		});
		expect(preview).toMatchObject(sent);
	});

	it("cf kv keys put shows a --file body by its path and size", async () => {
		writeFileSync("value.txt", "from a file");
		const { preview, sent } = await sendAndPreview([
			"kv",
			"keys",
			"put",
			"greeting",
			"--namespace-id",
			"ns",
			"--file",
			"value.txt",
		]);

		expect(sent).toMatchObject({
			bodyKind: "octet-stream",
			body: "from a file",
		});
		expect(preview).toMatchObject({
			bodyKind: "octet-stream",
			body: "<value.txt (11 bytes)>",
		});
	});

	it("cf dns records create previews the JSON body and query the typed call sends", async () => {
		const record = { type: "A", name: "www", content: "192.0.2.1" };
		const { preview, sent } = await sendAndPreview([
			"dns",
			"records",
			"create",
			"--zone",
			ZONE,
			"--body",
			JSON.stringify(record),
			"--include-shadow-metadata",
		]);

		expect(preview).toEqual({
			command: "cf dns records create",
			method: "POST",
			url: `${TEST_BASE_URL}/zones/${ZONE}/dns_records`,
			pathParams: { "zone-id": ZONE },
			query: { include_shadow_metadata: "true" },
			bodyKind: "json",
			body: record,
		});
		expect(preview).toMatchObject(sent);
	});

	it("cf scim users create previews its +json body as JSON", async () => {
		const user = {
			userName: "ada@example.com",
			emails: [{ value: "ada@example.com", primary: true }],
		};
		const { preview, sent } = await sendAndPreview([
			"scim",
			"users",
			"create",
			"--body",
			JSON.stringify(user),
		]);

		expect(preview).toEqual({
			command: "cf scim users create",
			method: "POST",
			url: `${TEST_BASE_URL}/accounts/test-account/scim/v2/Users`,
			pathParams: {},
			bodyKind: "json",
			body: user,
		});
		expect(preview).toMatchObject({
			method: sent.method,
			url: sent.url,
			bodyKind: sent.bodyKind,
			body: sent.body,
		});
	});
});
