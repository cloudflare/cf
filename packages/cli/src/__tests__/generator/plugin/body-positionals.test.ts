import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import * as bodyParser from "../../../lib/body-parser.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

function setup(code: string) {
	const send = vi.fn(async () => undefined);
	const requestApi = vi.fn(async () => undefined);
	const createCommandClient = vi.fn(async () => ({ send }));
	const formatDryRun = vi.fn();
	const source = stripTypeScriptTypes(
		code
			.slice(code.indexOf("function builder"))
			.replace("export default command;", "command;")
	);
	const command = new Script(source).runInNewContext({
		...bodyParser,
		operation: {},
		createCommandClient,
		formatDryRun,
		formatOutput: () => {},
		readFileForFlag: (path: string) => `contents of ${path}`,
		requestApi,
		runWithTelemetry: (
			_meta: unknown,
			_argv: unknown,
			task: () => Promise<void>
		) => task(),
		withProgress: (_label: string, task: () => Promise<unknown>) => task(),
	}) as CommandModule;
	return {
		send,
		requestApi,
		createCommandClient,
		formatDryRun,
		run: async (args: string[]) =>
			yargs(["save", ...args])
				.exitProcess(false)
				.command(command)
				.strict()
				.fail((message, error) => {
					throw error ?? new Error(message);
				})
				.parseAsync(),
	};
}

describe("body positionals with --body", () => {
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles({
			openapi: "3.0.3",
			info: { title: "Body positionals", version: "1" },
			paths: {
				"/things/{thing_id}": {
					post: {
						operationId: "saveThing",
						summary: "Save a thing",
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "save",
						"x-forge-params": {
							script_tag: { positional: true, flagName: "worker-tag" },
						},
						parameters: [
							{
								name: "thing_id",
								in: "path",
								required: true,
								schema: { type: "string" },
							},
						],
						requestBody: {
							required: true,
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/Input" },
								},
							},
						},
						responses: {
							"200": {
								description: "OK",
								content: { "application/json": { schema: { type: "object" } } },
							},
						},
					},
				},
			},
			components: {
				schemas: {
					Input: {
						type: "object",
						required: ["script_tag"],
						properties: {
							script_tag: { type: "string" },
							label: { type: "string" },
						},
					},
				},
			},
		});
	});
	const command = () => setup(files.get("things/save.ts") ?? "");

	it("keeps command usage and positional metadata consistent", () => {
		const { commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
			commands: CommandMeta[];
		};
		expect(commands[0]).toMatchObject({
			usage: "cf things save <thing-id> <worker-tag> [options]",
			arguments: [
				{ name: "thing-id", required: true },
				{ name: "worker-tag", required: true },
			],
		});
	});

	it.each([false, true])(
		"sends the same body in execution and dry run (dry run: %s)",
		async (dryRun) => {
			for (const [args, expected] of [
				[
					["tag", "--body", '{"label":"raw"}'],
					{ script_tag: "tag", label: "raw" },
				],
				[["tag", "--body", '{"script_tag":"tag"}'], { script_tag: "tag" }],
				[["tag", "--label", "flag"], { script_tag: "tag", label: "flag" }],
				[
					["tag", "--label", "ignored", "--body", '{"label":"raw"}'],
					{ script_tag: "tag", label: "raw" },
				],
			] as const) {
				const { run, send, formatDryRun } = command();
				await run(["thing", ...args, ...(dryRun ? ["--dry-run"] : [])]);
				if (dryRun) {
					expect(formatDryRun).toHaveBeenCalledExactlyOnceWith(
						expect.objectContaining({
							body: expected,
							pathParams: { "thing-id": "thing" },
						})
					);
					expect(send).not.toHaveBeenCalled();
				} else {
					expect(send).toHaveBeenCalledExactlyOnceWith(
						{},
						{ thing_id: "thing", body: expected }
					);
				}
			}
		}
	);

	it.each([false, true])(
		"rejects conflicting inputs before authentication (dry run: %s)",
		async (dryRun) => {
			const { run, send, createCommandClient, formatDryRun } = command();
			await expect(
				run([
					"thing",
					"tag",
					"--body",
					'{"script_tag":"other"}',
					...(dryRun ? ["--dry-run"] : []),
				])
			).rejects.toThrow(/worker-tag.*script_tag.*--body/);
			expect(createCommandClient).not.toHaveBeenCalled();
			expect(send).not.toHaveBeenCalled();
			expect(formatDryRun).not.toHaveBeenCalled();
		}
	);

	it.each(["null", "[]", "1", '"text"'])(
		"rejects a positional combined with non-object JSON %s",
		async (body) => {
			const { run, createCommandClient } = command();
			await expect(run(["thing", "tag", "--body", body])).rejects.toThrow(
				/--body must be a JSON object/
			);
			expect(createCommandClient).not.toHaveBeenCalled();
		}
	);

	it.each([false, true])(
		"requires a body positional even when --body contains its field (dry run: %s)",
		async (dryRun) => {
			for (const args of [[], ["--body", '{"script_tag":"tag"}']]) {
				const { run, createCommandClient, send, formatDryRun } = command();
				await expect(
					run(["thing", ...args, ...(dryRun ? ["--dry-run"] : [])])
				).rejects.toThrow(/Not enough non-option arguments/);
				expect(createCommandClient).not.toHaveBeenCalled();
				expect(send).not.toHaveBeenCalled();
				expect(formatDryRun).not.toHaveBeenCalled();
			}
		}
	);

	it("still requires URL positionals with --body", async () => {
		const { run, createCommandClient } = command();
		await expect(run(["--body", '{"script_tag":"tag"}'])).rejects.toThrow();
		expect(createCommandClient).not.toHaveBeenCalled();
	});
});

describe("body positionals with --file", () => {
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles({
			openapi: "3.0.3",
			info: { title: "File body positionals", version: "1" },
			paths: {
				"/things": {
					post: {
						operationId: "saveThing",
						summary: "Save a thing",
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "save",
						"x-forge-params": { text: { positional: true } },
						requestBody: {
							required: true,
							content: {
								"application/json": {
									schema: {
										type: "object",
										required: ["text"],
										properties: { text: { type: "string" } },
									},
								},
								"text/plain": { schema: { type: "string" } },
							},
						},
						responses: {
							"200": {
								description: "OK",
								content: { "application/json": { schema: { type: "object" } } },
							},
						},
					},
				},
			},
		});
	});
	const command = () => setup(files.get("things/save.ts") ?? "");

	it("shows the positional as optional in usage and metadata", () => {
		const { commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
			commands: CommandMeta[];
		};
		expect(commands[0]).toMatchObject({
			usage: "cf things save [text]",
			arguments: [{ name: "text", required: false }],
		});
		expect(files.get("things/save.ts")).toContain("command: 'save [text]'");
	});

	it("sends the file as the body without the positional", async () => {
		const { run, requestApi } = command();
		await run(["--file", "input.txt"]);
		expect(requestApi).toHaveBeenCalledExactlyOnceWith(
			expect.anything(),
			"POST",
			"/things",
			{
				body: "contents of input.txt",
				headers: { "Content-Type": "text/plain" },
			}
		);
	});

	it("still sends the positional without --file", async () => {
		const { run, requestApi } = command();
		await run(["hello"]);
		expect(requestApi).toHaveBeenCalledExactlyOnceWith(
			expect.anything(),
			"POST",
			"/things",
			{ body: { text: "hello" } }
		);
	});

	it.each([false, true])(
		"requires the positional without --file, even with --body (dry run: %s)",
		async (dryRun) => {
			for (const args of [[], ["--body", '{"text":"hello"}']]) {
				const { run, createCommandClient, requestApi, formatDryRun } =
					command();
				await expect(
					run([...args, ...(dryRun ? ["--dry-run"] : [])])
				).rejects.toThrow("<text> is required unless --file is set");
				expect(createCommandClient).not.toHaveBeenCalled();
				expect(requestApi).not.toHaveBeenCalled();
				expect(formatDryRun).not.toHaveBeenCalled();
			}
		}
	);
});

describe("variadic body positionals with --file", () => {
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles({
			openapi: "3.0.3",
			info: { title: "Variadic file body positionals", version: "1" },
			paths: {
				"/things": {
					post: {
						operationId: "saveThings",
						summary: "Save things",
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "save",
						"x-forge-params": { items: { positional: true } },
						requestBody: {
							required: true,
							content: {
								"application/json": {
									schema: {
										type: "object",
										required: ["items"],
										properties: {
											items: { type: "array", items: { type: "string" } },
										},
									},
								},
								"text/plain": { schema: { type: "string" } },
							},
						},
						responses: {
							"200": {
								description: "OK",
								content: { "application/json": { schema: { type: "object" } } },
							},
						},
					},
				},
			},
		});
	});
	const command = () => setup(files.get("things/save.ts") ?? "");

	it("requires at least one value without --file", async () => {
		const { run, requestApi } = command();
		await expect(run([])).rejects.toThrow(
			"<items> is required unless --file is set"
		);
		expect(requestApi).not.toHaveBeenCalled();
	});

	it("accepts --file without values", async () => {
		const { run, requestApi } = command();
		await run(["--file", "input.txt"]);
		expect(requestApi).toHaveBeenCalledOnce();
	});
});
