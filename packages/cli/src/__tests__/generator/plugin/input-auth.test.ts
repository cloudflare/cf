import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { describe, expect, it, vi } from "vite-plus/test";
import { handler } from "../../../../generator/plugin/emit/handler.js";
import { compactBody, parseBody } from "../../../lib/body-parser.js";
import {
	bodyParam,
	context,
	method,
	operation,
	param,
	wire,
} from "../../helpers/cli-plugin.js";
import { sandboxDryRun } from "../../helpers/sandbox-dry-run.js";

describe("authentication before required input", () => {
	function setup() {
		const ctx = context(
			method("create", "things.create"),
			"things",
			operation("post", "/accounts/{account_id}/things", {
				pathParams: [param("account_id")],
				hasRequestBody: true,
				requestContentTypes: ["application/json"],
				bodyParams: [
					bodyParam("kind", "string", ["kind"], {
						required: true,
						enumValues: ["one", "two"],
					}),
					bodyParam("value", "string", ["value"], {
						required: true,
						sensitive: true,
					}),
				],
				wire: wire({ hasRequest: true, body: "json", bodyRequired: true }),
			})
		);
		const events: string[] = [];
		const send = vi.fn(async (_operation: unknown, _request: unknown) => {
			events.push("send");
		});
		const { preview: formatDryRun, client, globals } = sandboxDryRun({ send });
		const createCommandClient = vi.fn(async (_argv: unknown) => {
			events.push("auth");
			return client;
		});
		const getAccountId = vi.fn(async () => {
			events.push("account");
			return "account";
		});
		const promptForRequiredEnumField = vi.fn(async () => {
			events.push("enum");
			return "one";
		});
		const promptForRequiredField = vi.fn(async () => {
			events.push("secret");
			return "secret-value";
		});
		const execute = new Script(
			stripTypeScriptTypes(`(async (argv) => {\n${handler(ctx).join("\n")}\n})`)
		).runInNewContext({
			...globals,
			createCommandClient,
			getAccountId,
			promptForRequiredEnumField,
			promptForRequiredField,
			compactBody,
			parseBody,
			operation: {},
			formatOutput: () => {},
			withProgress: async (_label: string, task: () => Promise<unknown>) =>
				task(),
		}) as (argv: Record<string, unknown>) => Promise<void>;
		return {
			execute,
			events,
			send,
			createCommandClient,
			getAccountId,
			promptForRequiredEnumField,
			promptForRequiredField,
			formatDryRun,
		};
	}

	it.each(["client", "account"])(
		"does not interact when %s authentication fails",
		async (failure) => {
			const c = setup();
			const error = new Error("Authentication failed");
			if (failure === "client") {
				c.createCommandClient.mockRejectedValue(error);
			} else {
				c.getAccountId.mockRejectedValue(error);
			}
			await expect(c.execute({})).rejects.toThrow(error);
			expect(c.promptForRequiredEnumField).not.toHaveBeenCalled();
			expect(c.promptForRequiredField).not.toHaveBeenCalled();
			expect(c.send).not.toHaveBeenCalled();
			expect(c.formatDryRun).not.toHaveBeenCalled();
		}
	);

	it("authenticates and selects the account before resolving required values", async () => {
		const c = setup();
		await c.execute({});
		expect(c.events).toEqual(["auth", "account", "enum", "secret", "send"]);
	});

	// The dry-run client and account need no credentials; see
	// commands/dry-run-from-request.test.ts.
	it("resolves dry-run input in the same order and previews the request instead of sending it", async () => {
		const c = setup();
		await c.execute({ dryRun: true });
		expect(c.events).toEqual(["auth", "account", "enum", "secret"]);
		expect(c.createCommandClient).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ dryRun: true })
		);
		expect(c.getAccountId).toHaveBeenCalledExactlyOnceWith({ dryRun: true });
		expect(c.formatDryRun).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ body: { kind: "one", value: "secret-value" } })
		);
		expect(c.send).not.toHaveBeenCalled();
	});
});
