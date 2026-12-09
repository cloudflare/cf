import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vite-plus/test";
import { mockOutputStreams } from "./helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "./helpers/msw.js";
import { runCf } from "./helpers/run-cf.js";

describe("--json-errors", () => {
	runInTempDir();
	setupMsw();
	const output = mockOutputStreams();
	const env = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DEBUG: undefined,
		CF_SEND_TELEMETRY: "false",
	};
	const namespaces = `${TEST_BASE_URL}/accounts/test-account/storage/kv/namespaces`;
	const list = ["kv", "namespaces", "list"];
	const get = ["kv", "keys", "get", "key", "--namespace-id", "ns-1"];
	const failure = {
		success: false,
		errors: [{ code: 10000, message: "Forbidden" }],
		messages: [{ code: 123, message: "Check the token scope" }],
	};

	it.each([
		{ args: list, url: namespaces },
		{ args: get, url: `${namespaces}/ns-1/values/key` },
	])("preserves API diagnostics for $args", async ({ args, url }) => {
		server.use(
			http.get(url, () => HttpResponse.json(failure, { status: 403 }))
		);
		await expect(
			runCf([...args, "--json-errors", "--quiet"], env)
		).rejects.toThrow();
		expect(output.out).toBe("");
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "api",
				message: "Forbidden",
				status: 403,
				errors: failure.errors,
				messages: failure.messages,
			},
		});
	});

	it.each([
		{ args: list, url: namespaces },
		{ args: get, url: `${namespaces}/ns-1/values/key` },
	])("distinguishes transport failures for $args", async ({ args, url }) => {
		server.use(http.get(url, () => HttpResponse.error()));
		await expect(runCf([...args, "--json-errors"], env)).rejects.toThrow();
		expect(JSON.parse(output.err)).toEqual({
			error: { kind: "transport", message: expect.any(String) },
		});
	});

	it("preserves the status of a failed envelope returned with HTTP 200", async () => {
		server.use(http.get(namespaces, () => HttpResponse.json(failure)));
		await expect(runCf([...list, "--json-errors"], env)).rejects.toThrow();
		expect(JSON.parse(output.err).error).toMatchObject({
			kind: "api",
			status: 200,
		});
	});

	it("reports usage errors without banners or plain-text hints on a terminal", async () => {
		output.setStderrTTY(true);
		await expect(
			runCf(["--json-errors", "--not-a-flag"], env)
		).rejects.toThrow();
		expect(JSON.parse(output.err)).toEqual({
			error: { kind: "usage", message: expect.stringContaining("not-a-flag") },
		});
	});

	it("preserves explicit nonzero exits from handwritten commands", async () => {
		await expect(
			runCf(["pages", "deploy", "--json-errors"], env)
		).resolves.toEqual({ exitCode: 1 });
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "command",
				message: expect.stringContaining("Legacy Pages is not supported"),
			},
		});
	});

	it.each(["dev", "build"])(
		"reports missing project tooling for %s without a human error box",
		async (command) => {
			output.setStderrTTY(true);
			await expect(runCf([command, "--json-errors"], env)).resolves.toEqual({
				exitCode: 1,
			});
			const lines = output.err.trimEnd().split("\n");
			const record = lines.pop() ?? "";
			expect(lines).toEqual(command === "build" ? ["├  Build"] : []);
			expect(JSON.parse(record)).toEqual({
				error: {
					kind: "command",
					message: expect.stringContaining(
						"No Cloudflare dev server is installed"
					),
				},
			});
		}
	);

	it("does not grant destructive confirmation in non-interactive mode", async () => {
		await expect(
			runCf(
				["kv", "namespaces", "delete", "ns-1", "--json-errors", "--quiet"],
				env
			)
		).resolves.toEqual({ exitCode: 1 });
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "command",
				message: expect.stringContaining("pass --force"),
			},
		});
	});

	it("leaves successful stdout unchanged", async () => {
		const result = [{ id: "ns-1", title: "prod" }];
		server.use(
			http.get(namespaces, () => HttpResponse.json({ success: true, result }))
		);
		await expect(runCf([...list, "--json-errors"], env)).resolves.toEqual({
			exitCode: 0,
		});
		expect(JSON.parse(output.out)).toEqual(result);
		expect(output.err).toBe("");
	});
});
