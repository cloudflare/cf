import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { formatDryRun, redactDryRunBody } from "../../lib/dry-run.js";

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

describe("dry runs of a built request", () => {
	it("shows the placeholder account as written and repeated query keys as arrays", async () => {
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		await formatDryRun({
			command: "cf example create",
			method: "POST",
			pathParams: {},
			request: {
				url: "https://api.cloudflare.com/client/v4/accounts/%3Caccount-id%3E/things?tag=x&tag=y&limit=5",
				headers: { "Content-Type": "application/json" },
				body: '{"name":"n"}',
			},
		});
		expect(JSON.parse(String(log.mock.lastCall?.[0]))).toEqual({
			command: "cf example create",
			method: "POST",
			url: "https://api.cloudflare.com/client/v4/accounts/<account-id>/things",
			pathParams: {},
			query: { tag: ["x", "y"], limit: "5" },
			bodyKind: "json",
			body: { name: "n" },
		});
	});
});
