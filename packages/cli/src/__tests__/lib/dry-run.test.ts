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

	it("shows request headers and hides sensitive ones", async () => {
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		await formatDryRun({
			command: "cf example update",
			method: "PUT",
			url: "https://api.cloudflare.com/client/v4/things/1",
			pathParams: {},
			headers: { "If-Match": "7", "X-Secret-Key": "hunter2-secret" },
			sensitiveHeaders: ["x-secret-key"],
		});
		const shown = JSON.parse(String(log.mock.lastCall?.[0]));
		expect(shown.headers).toEqual({
			"If-Match": "7",
			"X-Secret-Key": "<redacted>",
		});
		expect(log.mock.lastCall?.[0]).not.toContain("sensitiveHeaders");
	});
});
