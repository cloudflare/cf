import { writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	formatDryRun,
	previewFromRequest,
	redactDryRunBody,
} from "../../lib/dry-run.js";
import { readMultipartFile } from "../../lib/input-validation.js";

afterEach(() => vi.restoreAllMocks());

describe("dry-run redaction", () => {
	it("redacts known paths in nested objects and arrays without changing the body", () => {
		const body = {
			type: "secret_text",
			text: "hunter2-secret",
			credentials: [
				{ name: "first", token: "abc" },
				{ name: "second", token: "def" },
			],
		};

		expect(
			redactDryRunBody(body, [["text"], ["credentials", "token"]])
		).toEqual({
			type: "secret_text",
			text: "<redacted>",
			credentials: [
				{ name: "first", token: "<redacted>" },
				{ name: "second", token: "<redacted>" },
			],
		});
		expect(body.text).toBe("hunter2-secret");
		expect(body.credentials[0]?.token).toBe("abc");
	});

	it("redacts sensitive fields in a root array and non-string values", () => {
		expect(
			redactDryRunBody(
				[{ text: "one" }, { text: { private: "value" } }],
				[["text"]]
			)
		).toEqual([{ text: "<redacted>" }, { text: "<redacted>" }]);
	});

	it("hides secrets in formatted dry-run output", async () => {
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		const output = {
			command: "cf workers secrets update",
			method: "PUT",
			url: "https://api.cloudflare.com/client/v4/secrets",
			pathParams: {},
			body: { text: "hunter2-secret", type: "secret_text" },
		};
		await formatDryRun({ ...output, sensitiveBodyPaths: [["text"]] });
		expect(log.mock.lastCall?.[0]).toContain("<redacted>");
		expect(log.mock.lastCall?.[0]).not.toContain("hunter2-secret");
		expect(log.mock.lastCall?.[0]).not.toContain("sensitiveBodyPaths");
	});
});

describe("previews from recorded requests", () => {
	runInTempDir();

	const spec = {
		command: "cf example create",
		path: "/accounts/{account_id}/things/{thing_id}/parts",
		pathParams: { thing_id: "thing-id" },
	};

	it("shows placeholders as written and decodes path parameters", async () => {
		const preview = await previewFromRequest(
			{
				method: "POST",
				url: "https://api.cloudflare.com/client/v4/accounts/%3Caccount-id%3E/things/a%2Fb/parts?tag=x&tag=y&limit=5",
				headers: new Headers({ "Content-Type": "application/json" }),
				body: '{"name":"n"}',
			},
			spec
		);

		expect(preview).toEqual({
			command: "cf example create",
			method: "POST",
			url: "https://api.cloudflare.com/client/v4/accounts/<account-id>/things/a%2Fb/parts",
			pathParams: { "thing-id": "a/b" },
			query: { tag: ["x", "y"], limit: "5" },
			bodyKind: "json",
			body: { name: "n" },
		});
	});

	it("shows form fields by name and files as their contents", async () => {
		writeFileSync("a.txt", "a");
		writeFileSync("b.txt", "b");
		const form = new FormData();
		form.append("files", readMultipartFile("a.txt", "files"));
		form.append("files", readMultipartFile("b.txt", "files"));
		form.append("metadata", '{"k":1}');

		const preview = await previewFromRequest(
			{
				method: "POST",
				url: "https://api.cloudflare.com/client/v4/accounts/acc/things/t/parts",
				headers: new Headers(),
				body: form,
			},
			{ ...spec, query: true }
		);

		expect(preview).toMatchObject({
			query: {},
			bodyKind: "multipart",
			body: {
				files: ["<contents of a.txt>", "<contents of b.txt>"],
				metadata: '{"k":1}',
			},
		});
	});

	it("shows a request without a body as bodyKind none", async () => {
		const preview = await previewFromRequest(
			{
				method: "DELETE",
				url: "https://api.cloudflare.com/client/v4/accounts/acc/things/t/parts",
				headers: new Headers(),
				body: undefined,
			},
			spec
		);

		expect(preview).toEqual({
			command: "cf example create",
			method: "DELETE",
			url: "https://api.cloudflare.com/client/v4/accounts/acc/things/t/parts",
			pathParams: { "thing-id": "t" },
			bodyKind: "none",
		});
	});
});
