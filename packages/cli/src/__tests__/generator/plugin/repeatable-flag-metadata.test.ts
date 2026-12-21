import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { Client, type Operation } from "../../../api/client.js";
import { path } from "../../../api/path.js";
import { commandOptions } from "../../../lib/file-options.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandsMetadata } from "../../../lib/command-meta.js";

const response = {
	"200": {
		description: "OK",
		content: { "application/json": { schema: { type: "object" } } },
	},
};

const stringArray = { type: "array", items: { type: "string" } };

let files: Map<string, string>;
beforeAll(() => {
	files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Repeatable flags", version: "1" },
		paths: {
			"/things": {
				get: {
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "list",
					summary: "List things",
					parameters: [
						{ name: "assetIds", in: "query", schema: stringArray },
						{
							// A scalar or an array, as the API documents a repeatable query.
							name: "tag",
							in: "query",
							explode: true,
							schema: { anyOf: [{ type: "string" }, stringArray] },
						},
						{ name: "owner", in: "query", schema: { type: "string" } },
					],
					responses: response,
				},
				post: {
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "create",
					summary: "Create a thing",
					requestBody: {
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										formats: stringArray,
										name: { type: "string" },
									},
								},
							},
						},
					},
					responses: response,
				},
			},
		},
	});
});

function options(name: string) {
	const metadata = JSON.parse(
		files.get("_meta/commands.json") ?? "{}"
	) as CommandsMetadata;
	const command = metadata.commands.find(
		(c) => c.command === `cf things ${name}`
	);
	expect(command).toBeDefined();
	return command?.options ?? [];
}

describe("repeatable flag metadata", () => {
	it("marks repeatable query flags as arrays", () => {
		const list = options("list");
		expect(list.find((o) => o.name === "asset-ids")).toMatchObject({
			type: "string",
			array: true,
		});
		expect(list.find((o) => o.name === "owner")?.array).toBeUndefined();
	});

	it("marks a query that takes a scalar or an array as an array", () => {
		expect(options("list").find((o) => o.name === "tag")).toMatchObject({
			type: "string",
			array: true,
		});
	});

	it("marks repeatable body flags as arrays", () => {
		const create = options("create");
		expect(create.find((o) => o.name === "formats")).toMatchObject({
			type: "string",
			array: true,
		});
		expect(create.find((o) => o.name === "name")?.array).toBeUndefined();
	});

	it("agrees with the flags the command builder registers", () => {
		const source = files.get("things/list.ts") ?? "";
		expect(source).toContain('"asset-ids":{"type":"string","array":true');
		expect(source).toContain('"tag":{"type":"string","array":true');
	});
});

describe("repeated query values", () => {
	async function run(flags: string[]) {
		const operation = new Script(
			`${stripTypeScriptTypes(files.get("_operations/things/list.ts") ?? "")
				.replace(/^import[\s\S]*?;\n/gm, "")
				.replace("export default", "const operation =")}\noperation;`
		).runInNewContext({ path }) as Operation;
		const source = stripTypeScriptTypes(files.get("things/list.ts") ?? "")
			.replace(/^import[\s\S]*?;\n/gm, "")
			.replace("export default command;", "command;");
		const urls: URL[] = [];
		const client = new Client({
			baseUrl: "https://api.example.test",
			fetch: async (input) => {
				urls.push(new URL(input instanceof Request ? input.url : input));
				return Response.json({ success: true, result: [] });
			},
		});
		const command = new Script(source).runInNewContext({
			commandOptions,
			operation,
			createCommandClient: async () => client,
			formatOutput: () => {},
			withProgress: async (_label: string, task: () => Promise<unknown>) =>
				task(),
			runWithTelemetry: (
				_info: unknown,
				_argv: unknown,
				task: () => Promise<void>
			) => task(),
		}) as CommandModule;
		await yargs(["list", ...flags])
			.exitProcess(false)
			.command(command)
			.strict()
			.fail((message, error) => {
				throw error ?? new Error(message);
			})
			.parseAsync();
		return urls;
	}

	it("sends each repeated asset id as its own query value", async () => {
		const urls = await run(["--asset-ids", "a", "--asset-ids", "b"]);
		expect(urls[0]?.searchParams.getAll("assetIds")).toEqual(["a", "b"]);
	});

	it("sends each repeated tag as its own query value", async () => {
		const urls = await run(["--tag", "env=prod", "--tag", "team=web"]);
		expect(urls[0]?.searchParams.getAll("tag")).toEqual([
			"env=prod",
			"team=web",
		]);
	});

	it("sends a single tag as one query value", async () => {
		const urls = await run(["--tag", "env=prod"]);
		expect(urls[0]?.searchParams.getAll("tag")).toEqual(["env=prod"]);
	});
});
