import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { preserveParameterSchemaDeprecations } from "../../../../generator/openapi.js";
import { commandOptions } from "../../../lib/file-options.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

const legacy = { type: "string", deprecated: true };
const live = { type: "string", deprecated: false };
const legacyRef = { $ref: "#/components/schemas/LegacyString" };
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
					name: "referenced_filter",
					in: "query",
					schema: legacyRef,
				},
				{
					name: "inline_filter",
					in: "query",
					schema: legacy,
				},
				{
					name: "current_filter",
					in: "query",
					schema: live,
				},
				{ $ref: "#/components/parameters/LegacyHeader" },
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
								referenced: legacyRef,
								wrapped: { allOf: [legacyRef] },
								container: { $ref: "#/components/schemas/LegacyContainer" },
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
			"referenced-filter",
			"inline-filter",
			"x-referenced",
			"inherited-filter",
			"x-legacy",
			"input",
			"referenced",
			"wrapped",
			"container-child",
			"scope-account",
			"settings-label",
			"items",
			"labels",
			"value",
		],
		current: [
			"legacy-id",
			"current-filter",
			"scope-current",
			"current",
			"body",
			"dry-run",
		],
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
								{
									type: "object",
									properties: {
										shared: legacy,
										old: legacy,
										settings: {
											type: "object",
											deprecated: true,
											properties: { inherited: live, current: live },
										},
									},
								},
								{
									type: "object",
									properties: {
										shared: live,
										old: legacy,
										settings: {
											type: "object",
											properties: { inherited: legacy, current: live },
										},
									},
								},
							],
						},
					},
				},
			},
		},
		deprecated: ["old", "settings-inherited"],
		current: ["shared", "settings-current", "body", "dry-run"],
	},
	{
		name: "alternatives",
		path: "/alternatives",
		operation: {
			requestBody: {
				content: {
					"application/json": {
						schema: {
							anyOf: [
								{ $ref: "#/components/schemas/LegacyAlternative" },
								{
									type: "object",
									properties: {
										settings: {
											type: "object",
											properties: { shared: live, inherited: legacyRef },
										},
									},
								},
							],
						},
					},
				},
			},
		},
		deprecated: ["old", "settings-inherited"],
		current: ["settings-shared", "body", "dry-run"],
	},
];

let files: Map<string, string>;
let commands: CommandMeta[];
beforeAll(() => {
	const spec = {
		openapi: "3.0.3",
		info: { title: "Deprecated parameters", version: "1" },
		components: {
			parameters: {
				LegacyHeader: { name: "X-Referenced", in: "header", schema: legacy },
			},
			schemas: {
				LegacyString: legacy,
				LegacyContainer: {
					type: "object",
					deprecated: true,
					properties: { child: live },
				},
				LegacyAlternative: {
					type: "object",
					deprecated: true,
					properties: {
						old: live,
						settings: {
							type: "object",
							properties: { shared: live, inherited: live },
						},
					},
				},
			},
		},
		paths: Object.fromEntries(
			cases.map(({ name, path, operation }) => [
				path,
				{
					...(name === "create"
						? {
								parameters: [
									{ name: "inherited_filter", in: "query", schema: legacy },
								],
							}
						: {}),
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
	};
	preserveParameterSchemaDeprecations(spec);
	files = generateFiles(spec);
	({ commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	});
}, 60_000);

function load(name: string): CommandModule {
	const source = stripTypeScriptTypes(files.get(`things/${name}.ts`) ?? "")
		.replace(/^import[\s\S]*?;\n/gm, "")
		.replace("export default command;", "command;");
	return new Script(source).runInNewContext({
		commandOptions,
	}) as CommandModule;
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
					new RegExp(
						`^\\s*(?:--)?${input}(?=\\s|$)[^\\n]*\\[deprecated\\]`,
						"m"
					)
				);
				expect(inputs.find((item) => item.name === input)).toHaveProperty(
					"deprecated",
					true
				);
			}
			for (const input of current) {
				expect(help).toMatch(new RegExp(`^\\s*(?:--)?${input}(?=\\s|$)`, "m"));
				expect(help).not.toMatch(
					new RegExp(
						`^\\s*(?:--)?${input}(?=\\s|$)[^\\n]*\\[deprecated\\]`,
						"m"
					)
				);
				expect(inputs.find((item) => item.name === input)).not.toHaveProperty(
					"deprecated"
				);
			}
			expect(help).toContain(name === "create" ? "Legacy account" : "--body");
		}
	);

	it("emits the default deprecation marker for a positional", () => {
		expect(files.get("things/create.ts")).toContain(
			".deprecateOption('input')"
		);
	});

	it("accepts deprecated inputs", () => {
		const argv = yargs([
			"create",
			"thing",
			"legacy input",
			"--filter",
			"old",
			"--x-legacy",
			"header",
			"--scope-account",
			"account",
			"--referenced-filter",
			"old filter",
			"--inline-filter",
			"older filter",
			"--referenced",
			"old value",
		])
			.command({ ...load("create"), handler: () => {} })
			.strict()
			.exitProcess(false)
			.fail((message, error) => {
				throw error ?? new Error(message);
			})
			.parseSync();
		expect(argv).toMatchObject({
			"legacy-id": "thing",
			input: "legacy input",
			filter: "old",
			"x-legacy": "header",
			"scope-account": "account",
			"referenced-filter": "old filter",
			"inline-filter": "older filter",
			referenced: "old value",
		});
	});
});
