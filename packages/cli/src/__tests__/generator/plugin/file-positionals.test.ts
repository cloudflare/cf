import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import * as bodyParser from "../../../lib/body-parser.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

function setup(code: string) {
	const createCommandClient = vi.fn(async () => ({ send: vi.fn() }));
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
		runWithTelemetry: (
			_meta: unknown,
			_argv: unknown,
			task: () => Promise<void>
		) => task(),
		withProgress: (_label: string, task: () => Promise<unknown>) => task(),
	}) as CommandModule;
	return {
		createCommandClient,
		formatDryRun,
		run: async (args: string[]) =>
			yargs(["query", ...args])
				.exitProcess(false)
				.command(command)
				.strict()
				.fail((message, error) => {
					throw error ?? new Error(message);
				})
				.parseAsync(),
	};
}

// A body field promoted to a positional, on an operation whose `--file`
// sends the file as the whole request body, as `cf sql query` does.
describe("body positionals with --file", () => {
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles({
			openapi: "3.0.3",
			info: { title: "File positionals", version: "1" },
			paths: {
				"/analytics/sql": {
					post: {
						operationId: "runQuery",
						summary: "Run a query",
						"x-fern-sdk-group-name": "sql",
						"x-fern-sdk-method-name": "query",
						"x-forge-params": { query: { positional: true } },
						requestBody: {
							required: true,
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/Input" },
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
			components: {
				schemas: {
					Input: {
						type: "object",
						required: ["query"],
						properties: { query: { type: "string" } },
					},
				},
			},
		});
	});
	const command = () => setup(files.get("sql/query.ts") ?? "");

	it("accepts --file without the body positional", async () => {
		const { run, formatDryRun, createCommandClient } = command();
		await run(["--file", "query.sql", "--dry-run"]);
		expect(formatDryRun).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ body: { file: "query.sql" } })
		);
		expect(createCommandClient).not.toHaveBeenCalled();
	});

	it("advertises the body positional as optional", () => {
		const { commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
			commands: CommandMeta[];
		};
		expect(commands[0]).toMatchObject({
			usage: "cf sql query [query]",
			arguments: [{ name: "query", required: false }],
		});
	});

	it.each([[[]], [["--body", '{"query":"SELECT 1"}']]])(
		"still requires the body positional without --file (%j)",
		async (args) => {
			const { run, formatDryRun, createCommandClient } = command();
			await expect(run([...args, "--dry-run"])).rejects.toThrow();
			expect(formatDryRun).not.toHaveBeenCalled();
			expect(createCommandClient).not.toHaveBeenCalled();
		}
	);

	it("still accepts an inline query", async () => {
		const { run, formatDryRun } = command();
		await run(["SELECT 1", "--dry-run"]);
		expect(formatDryRun).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ body: { query: "SELECT 1" } })
		);
	});
});
