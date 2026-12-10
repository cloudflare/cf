import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import {
	compactBody,
	parseBody,
	parseObjectArray,
	parseJsonMap,
	parseScalarValue,
} from "../../../lib/body-parser.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

const legacy = { type: "string", deprecated: true };
const live = { type: "string", deprecated: false };
const responses = { "200": { description: "OK" } };
const cases = [
	{
		name: "create",
		path: "/things/{legacy_id}",
		operation: {
			parameters: [
				{
					name: "legacy_id",
					in: "path",
					required: true,
					deprecated: true,
					schema: { type: "string" },
				},
				{
					name: "filter",
					in: "query",
					deprecated: true,
					schema: { type: "string" },
				},
				{
					name: "X-Legacy",
					in: "header",
					deprecated: true,
					schema: { type: "string" },
				},
			],
			"x-forge-params": {
				input: { positional: true, description: "Legacy input" },
				"scope.accountTag": {
					flagName: "scope-account",
					description: "Legacy account",
				},
			},
			requestBody: {
				content: {
					"application/json": {
						schema: {
							type: "object",
							properties: {
								input: legacy,
								scope: {
									type: "object",
									properties: { accountTag: legacy, current: live },
								},
								settings: {
									type: "object",
									deprecated: true,
									properties: { label: live },
								},
								items: {
									type: "array",
									deprecated: true,
									items: { type: "object", properties: { name: live } },
								},
								labels: {
									type: "object",
									deprecated: true,
									additionalProperties: { type: "string" },
								},
								value: {
									deprecated: true,
									oneOf: [{ type: "string" }, { type: "number" }],
								},
								current: live,
							},
						},
					},
				},
			},
		},
		deprecated: [
			"filter",
			"x-legacy",
			"input",
			"scope-account",
			"settings-label",
			"items",
			"labels",
			"value",
		],
		current: ["legacy-id", "scope-current", "current", "body", "dry-run"],
	},
	{
		name: "upload",
		path: "/upload",
		operation: {
			requestBody: {
				content: {
					"multipart/form-data": {
						schema: {
							type: "object",
							properties: {
								file: { ...legacy, format: "binary" },
								attachment: { ...legacy, format: "binary" },
								label: legacy,
								current: live,
							},
						},
					},
				},
			},
		},
		deprecated: ["file", "attachment", "label"],
		current: ["current", "body", "dry-run"],
	},
	{
		name: "variants",
		path: "/variants",
		operation: {
			requestBody: {
				content: {
					"application/json": {
						schema: {
							oneOf: [
								{ type: "object", properties: { shared: legacy, old: legacy } },
								{ type: "object", properties: { shared: live, old: legacy } },
							],
						},
					},
				},
			},
		},
		deprecated: ["old"],
		current: ["shared", "body", "dry-run"],
	},
];

let files: Map<string, string>;
let commands: CommandMeta[];
beforeAll(() => {
	files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Deprecated parameters", version: "1" },
		paths: Object.fromEntries(
			cases.map(({ name, path, operation }) => [
				path,
				{
					post: {
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": name,
						description: `Run ${name}`,
						...operation,
						responses,
					},
				},
			])
		),
	});
	({ commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	});
}, 60_000);

function load(
	name: string,
	globals: Record<string, unknown> = {}
): CommandModule {
	const source = stripTypeScriptTypes(files.get(`things/${name}.ts`) ?? "")
		.replace(/^import[\s\S]*?;\n/gm, "")
		.replace("export default command;", "command;");
	return new Script(source).runInNewContext(globals) as CommandModule;
}

describe("deprecated parameters", () => {
	it.each(cases)(
		"marks deprecated inputs in $name help and metadata",
		async ({ name, deprecated, current }) => {
			const help = await yargs([name]).command(load(name)).wrap(null).getHelp();
			const meta = commands.find(
				(command) => command.command === `cf things ${name}`
			);
			const inputs = [...(meta?.arguments ?? []), ...(meta?.options ?? [])];
			for (const input of deprecated) {
				expect(help).toMatch(
					new RegExp(`^\\s*(?:--)?${input}\\b[^\\n]*\\[deprecated\\]`, "m")
				);
				expect(inputs.find((item) => item.name === input)).toHaveProperty(
					"deprecated",
					true
				);
			}
			for (const input of current) {
				expect(help).toMatch(new RegExp(`^\\s*(?:--)?${input}\\b`, "m"));
				expect(help).not.toMatch(
					new RegExp(`^\\s*(?:--)?${input}\\b[^\\n]*\\[deprecated\\]`, "m")
				);
				expect(inputs.find((item) => item.name === input)).not.toHaveProperty(
					"deprecated"
				);
			}
			expect(help).toContain(name === "create" ? "Legacy account" : "--body");
		}
	);

	it("keeps deprecated inputs in the dry-run request preview", async () => {
		const formatDryRun = vi.fn();
		const command = load("create", {
			compactBody,
			parseBody,
			parseObjectArray,
			parseJsonMap,
			parseScalarValue,
			formatDryRun,
			URLSearchParams,
			runWithTelemetry: (
				_info: unknown,
				_argv: unknown,
				run: () => Promise<void>
			) => run(),
		});
		await yargs([
			"create",
			"thing",
			"legacy input",
			"--filter",
			"old",
			"--x-legacy",
			"header",
			"--scope-account",
			"account",
			"--dry-run",
		])
			.command(command)
			.strict()
			.exitProcess(false)
			.fail((message, error) => {
				throw error ?? new Error(message);
			})
			.parseAsync();
		expect(formatDryRun).toHaveBeenCalledWith(
			expect.objectContaining({
				url: "https://api.cloudflare.com/client/v4/things/thing",
				pathParams: { "legacy-id": "thing" },
				query: { filter: "old" },
				body: { input: "legacy input", scope: { accountTag: "account" } },
			})
		);
	});
});
