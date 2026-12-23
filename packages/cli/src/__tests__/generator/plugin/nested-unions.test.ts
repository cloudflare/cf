import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import {
	compactBody,
	parseBody,
	setNestedValue,
} from "../../../lib/body-parser.js";
import { validateBodyUnions } from "../../../lib/body-unions.js";
import { commandOptions } from "../../../lib/file-options.js";
import { finiteNumber } from "../../../lib/input-validation.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import { previewStubs } from "../../helpers/preview-stubs.js";

type Json = Record<string, unknown>;
const id = "b07a1f7c-1b34-4fba-9c57-f8033b913973";
function scope(explicit: boolean): Json {
	return {
		...(explicit ? { discriminator: { propertyName: "type" } } : {}),
		oneOf: [
			{
				type: "object",
				additionalProperties: false,
				required: ["type"],
				properties: { type: { type: "string", enum: ["default"] } },
			},
			{
				type: "object",
				additionalProperties: false,
				required: ["type", "dataset_ids"],
				properties: {
					type: { type: "string", enum: ["datasets"] },
					dataset_ids: {
						type: "array",
						minItems: 1,
						maxItems: 50,
						items: { type: "string", format: "uuid" },
						"x-fern-property-name": "ids",
					},
				},
			},
		],
	};
}
function generate(schema: Json, schemas: Json = {}): Map<string, string> {
	const paths: Json = {};
	for (const [verb, name] of [
		["post", "create"],
		["put", "update"],
	] as const) {
		paths[`/things/${name}`] = {
			[verb]: {
				summary: `${name} a thing`,
				"x-fern-sdk-group-name": "things",
				"x-fern-sdk-method-name": name,
				requestBody: {
					required: true,
					content: {
						"application/json": { schema },
					},
				},
				responses: {
					"200": {
						description: "OK",
						content: { "application/json": { schema: { type: "object" } } },
					},
				},
			},
		};
	}
	return generateFiles({
		openapi: "3.0.3",
		info: { title: "Nested unions", version: "1" },
		paths,
		components: { schemas },
	});
}

// Execute the regenerated builder and handler, replacing only I/O.
function command(code: string) {
	const send = vi.fn(
		async (_operation: unknown, _request: { body: unknown }) => undefined
	);
	const { formatDryRun: preview, prepare, globals } = previewStubs();
	const source = stripTypeScriptTypes(
		code
			.slice(code.indexOf("function builder"))
			.replace("export default command;", "command;")
	);
	const module = new Script(source).runInNewContext({
		commandOptions,
		compactBody,
		parseBody,
		setNestedValue,
		validateBodyUnions,
		finiteNumber,
		...globals,
		operation: {},
		createCommandClient: async () => ({ send, prepare }),
		requestApi: async (
			_client: unknown,
			_method: string,
			_path: string,
			request: { body: unknown }
		) => send({}, request),
		runWithTelemetry: async (
			_meta: unknown,
			_argv: unknown,
			task: () => Promise<void>
		) => task(),
		withProgress: async (_label: string, task: () => Promise<unknown>) =>
			task(),
		formatOutput: () => {},
	}) as CommandModule;
	return {
		send,
		preview,
		run: async (argv: string[]) =>
			yargs(argv)
				.exitProcess(false)
				.command(module)
				.strict()
				.fail((message, error) => {
					throw error ?? new Error(message);
				})
				.parseAsync(),
	};
}

describe("root object anyOf flags", () => {
	let code: string;
	beforeAll(() => {
		const shared = {
			alias: { type: "string" },
			default_config: { type: "boolean" },
			rate_limit_period: { type: "number", default: 60 },
		};
		const required = ["alias", "default_config", "provider_slug"];
		code =
			generate({
				anyOf: [
					{
						type: "object",
						additionalProperties: false,
						required: [...required, "aws_role"],
						properties: {
							...shared,
							provider_slug: { type: "string", enum: ["aws-bedrock"] },
							aws_role: {
								type: "object",
								additionalProperties: false,
								required: ["role_arn", "sts_region"],
								properties: {
									role_arn: { type: "string" },
									sts_region: {
										type: "string",
										"x-fern-property-name": "region",
									},
								},
							},
						},
					},
					{
						type: "object",
						additionalProperties: false,
						required,
						properties: {
							...shared,
							provider_slug: { type: "string" },
							secret: { type: "string", "x-forge-sensitive": true },
						},
					},
				],
			}).get("things/create.ts") ?? "";
	});

	const common = ["create", "--alias", "example", "--default-config=false"];
	const role = [
		...common,
		"--provider-slug",
		"aws-bedrock",
		"--aws-role-role-arn",
		"example-arn",
	];

	it("groups every alternative and names the owning flag for nested JSON errors", () => {
		expect(() =>
			validateBodyUnions({ "cookie/list": [{}], "cookie/list-extra": {} }, [
				{
					path: [],
					alternatives: [
						{
							type: "object",
							properties: {
								"cookie/list": {
									type: "array",
									items: { type: "object", required: ["name"] },
								},
								"cookie/list-extra": { type: "object", required: ["name"] },
							},
						},
						{ type: "object", required: ["headers"] },
					],
					flags: [
						{ path: ["cookie/list"], name: "--cookies" },
						{ path: ["headers"], name: "--headers" },
					],
				},
			])
		).toThrowErrorMatchingInlineSnapshot(`
			[Error: Invalid request body: flags must match at least one allowed shape.

			Fix all errors in one alternative:

			Alternative 1:
			- --cookies (\`/0/name\`) is required
			- \`/cookie~1list-extra/name\` is required

			Alternative 2:
			- --headers is required

			Pass --body with a complete request body if it cannot be supplied as flags.]
		`);
	});

	it.each([10, 12])(
		"reports up to ten alternatives when there are %i",
		(alternativeCount) => {
			const requiredByAlternative = [
				["username", "password", "host"],
				["token", "endpoint"],
				...Array.from({ length: alternativeCount - 2 }, (_, index) => [
					`field-${index + 1}`,
				]),
			];
			const expectedGroups =
				alternativeCount === 10
					? requiredByAlternative
					: requiredByAlternative.slice(2);
			const expectedDetails = [
				"Fix all errors in one alternative:",
				...expectedGroups.map((fields, index) =>
					[
						`Alternative ${index + 1}:`,
						...fields.map((field) => `- --${field} is required`),
					].join("\n")
				),
				...(alternativeCount > 10
					? ["Showing the 10 alternatives with the fewest errors (2 omitted)."]
					: []),
				"Pass --body with a complete request body if it cannot be supplied as flags.",
			].join("\n\n");
			expect(() =>
				validateBodyUnions({}, [
					{
						path: [],
						alternatives: requiredByAlternative.map((required) => ({
							required,
						})),
						flags: requiredByAlternative.flat().map((field) => ({
							path: [field],
							name: `--${field}`,
						})),
					},
				])
			).toThrow(expectedDetails);
		}
	);

	it("sends stored-key flags, preserving explicit false without injecting defaults", async () => {
		const fixture = command(code);
		await fixture.run([
			...common,
			"--provider-slug",
			"openai",
			"--secret",
			"example-secret",
		]);
		expect(fixture.send.mock.calls[0]?.[1].body).toEqual({
			alias: "example",
			default_config: false,
			provider_slug: "openai",
			secret: "example-secret",
		});
	});

	it("assembles the same IAM role in dry-run and on the wire", async () => {
		const fixture = command(code);
		const flags = [...role, "--aws-role-region", "us-east-1"];
		await fixture.run(flags);
		await fixture.run([...flags, "--dry-run"]);
		expect(fixture.preview.mock.calls[0]?.[0].body).toEqual({
			alias: "example",
			default_config: false,
			provider_slug: "aws-bedrock",
			aws_role: { role_arn: "example-arn", sts_region: "us-east-1" },
		});
		expect(fixture.preview.mock.calls[0]?.[0].body).toEqual(
			fixture.send.mock.calls[0]?.[1].body
		);
	});

	it.each([false, true])(
		"names missing and incompatible flags in separate alternatives (%j)",
		async (dryRun) => {
			const fixture = command(code);
			await expect(
				fixture.run(dryRun ? [...role, "--dry-run"] : role)
			).rejects.toThrow(
				"Alternative 1:\n- --aws-role-region is required\n\n" +
					"Alternative 2:\n- --aws-role-role-arn is not allowed"
			);
			expect(fixture.send).not.toHaveBeenCalled();
			expect(fixture.preview).not.toHaveBeenCalled();
		}
	);

	it("rejects missing body fields, but retains the explicit JSON escape hatch", async () => {
		const fixture = command(code);
		await expect(fixture.run(["create"])).rejects.toThrow(
			"--alias is required"
		);
		await fixture.run(["create", "--body", '{"unprojected_field":true}']);
		expect(fixture.send.mock.calls[0]?.[1].body).toEqual({
			unprojected_field: true,
		});
	});

	it("rejects fields from incompatible closed alternatives", async () => {
		const fixture = command(code);
		await expect(
			fixture.run([
				...role,
				"--aws-role-region",
				"us-east-1",
				"--secret",
				"example-secret",
			])
		).rejects.toThrow(
			"Alternative 1:\n- --secret is not allowed\n\n" +
				"Alternative 2:\n- --aws-role-role-arn, --aws-role-region are not allowed"
		);
		expect(fixture.send).not.toHaveBeenCalled();
	});

	it("accepts overlapping branches and a combination allowed by open objects", async () => {
		const open =
			generate({
				anyOf: ["left", "right"].map((key) => ({
					type: "object",
					additionalProperties: true,
					required: [key],
					properties: { [key]: { type: "string" } },
				})),
			}).get("things/create.ts") ?? "";
		const fixture = command(open);
		await fixture.run(["create", "--left", "a", "--right", "b"]);
		expect(fixture.send.mock.calls[0]?.[1].body).toEqual({
			left: "a",
			right: "b",
		});
	});
});

describe("read-only request properties", () => {
	it.each([false, true])(
		"merges read-only annotations across intersections (reversed: %s)",
		async (reversed) => {
			const members = [
				{
					type: "object",
					properties: {
						server_id: { type: "string", readOnly: true },
						server_state: { type: "string", readOnly: true },
					},
				},
				{
					type: "object",
					required: ["server_id", "server_state", "value", "kind"],
					properties: {
						server_id: { type: "string" },
						server_state: { type: "string", enum: ["response"] },
						value: { type: "string" },
						kind: { type: "string", enum: ["request"] },
					},
				},
			];
			const files = generate({
				allOf: reversed ? members.toReversed() : members,
			});
			for (const name of ["create", "update"]) {
				const code = files.get(`things/${name}.ts`) ?? "";
				const operation = files.get(`_operations/things/${name}.ts`) ?? "";
				expect(code).not.toMatch(/server[_-](?:id|state)/);
				expect(operation).not.toMatch(/server[_-](?:id|state)/);
				expect(operation).toContain('kind: "request"');
				expect(code).toContain("promptForRequiredField('value'");
				const c = command(code);
				await c.run([name, "--value", "ok", "--kind", "request"]);
				expect(c.send).toHaveBeenCalledWith(
					{},
					{ body: { value: "ok", kind: "request" } }
				);
				await expect(
					c.run([name, "--server-id", "ignored", "--value", "ok"])
				).rejects.toThrow(/Unknown argument/);
			}
		}
	);

	it.each([false, true])(
		"merges nested read-only annotations across intersections (reversed: %s)",
		async (reversed) => {
			const members = [
				{
					type: "object",
					properties: {
						tags: { type: "array", items: { type: "string" } },
						enabled: { type: "boolean" },
						settings: {
							type: "object",
							properties: { id: { type: "string", readOnly: true } },
						},
					},
				},
				{
					type: "object",
					required: ["settings"],
					properties: {
						tags: { type: "array", items: { type: "string" } },
						enabled: { type: "boolean" },
						settings: {
							type: "object",
							required: ["id", "value"],
							properties: { id: { type: "string" }, value: { type: "string" } },
						},
					},
				},
			];
			const files = generate({
				allOf: reversed ? members.toReversed() : members,
			});
			for (const name of ["create", "update"]) {
				const code = files.get(`things/${name}.ts`) ?? "";
				expect(code).not.toMatch(/settings[_-]id|["']id["']/);
				expect(code).toContain("promptForRequiredField('settings-value'");
				const c = command(code);
				await c.run([
					name,
					"--settings-value",
					"ok",
					"--tags",
					"first",
					"second",
					"--enabled",
				]);
				expect(c.send).toHaveBeenCalledWith(
					{},
					{
						body: {
							settings: { value: "ok" },
							tags: ["first", "second"],
							enabled: true,
						},
					}
				);
			}
		}
	);

	it("ignores required response fields in generated prompts and union validation", async () => {
		const files = generate({
			type: "object",
			required: ["server_top"],
			properties: {
				server_top: { type: "string", readOnly: true },
				settings: {
					type: "object",
					properties: {
						scope: {
							oneOf: ["first", "second"].map((kind) => ({
								type: "object",
								additionalProperties: false,
								required: ["kind", "server_id"],
								properties: {
									kind: { type: "string", enum: [kind] },
									server_id: {
										type: "string",
										enum: ["server"],
										readOnly: true,
									},
								},
							})),
						},
					},
				},
			},
		});
		const code = files.get("things/create.ts") ?? "";
		expect(code).not.toContain("server_top");
		expect(code).not.toContain('"settings-scope-server-id":{');
		const start = code.indexOf("const bodyUnions:");
		const definition = code.slice(start, code.indexOf(";\n", start) + 1);
		const constraints = new Script(
			`${stripTypeScriptTypes(definition)}\nbodyUnions;`
		).runInNewContext() as Parameters<typeof validateBodyUnions>[1];
		for (const scopeValue of [
			{ kind: "first" },
			{ kind: "first", server_id: false },
		]) {
			const body = { settings: { scope: scopeValue } };
			expect(validateBodyUnions(body, constraints)).toBe(body);
		}
		expect(() =>
			validateBodyUnions(
				{ settings: { scope: { kind: "invalid" } } },
				constraints
			)
		).toThrow(/allowed shape/);
		const c = command(code);
		await c.run(["create", "--settings-scope-kind", "first"]);
		expect(c.send).toHaveBeenCalled();
	});

	it("does not use response-only selectors to impose request branch conflicts", async () => {
		const files = generate({
			type: "object",
			properties: {
				settings: {
					type: "object",
					properties: {
						scope: {
							discriminator: { propertyName: "kind" },
							oneOf: ["left", "right"].map((kind) => ({
								type: "object",
								required: ["kind"],
								properties: {
									kind: { type: "string", enum: [kind], readOnly: true },
									[kind]: { type: "string" },
								},
							})),
						},
					},
				},
			},
		});
		const code = files.get("things/create.ts") ?? "";
		expect(code).not.toContain("validateBodyUnions");
		expect(code).not.toContain('"settings-scope-kind":{');
		const c = command(code);
		await c.run([
			"create",
			"--settings-scope-left",
			"a",
			"--settings-scope-right",
			"b",
		]);
		expect(c.send).toHaveBeenCalled();
	});
});

describe.each([false, true])(
	"nested unions (explicit discriminator and reference: %s)",
	(explicit) => {
		let files: Map<string, string>;
		beforeAll(() => {
			files = generate(
				{
					type: "object",
					properties: {
						settings: {
							type: "object",
							properties: {
								scope: explicit
									? { $ref: "#/components/schemas/Scope" }
									: scope(explicit),
							},
						},
					},
				},
				explicit ? { Scope: scope(explicit) } : {}
			);
		});
		describe.each(["create", "update"])("%s", (name) => {
			const flag = (suffix: string) => `--settings-scope-${suffix}`;
			it.each([false, true])(
				"accepts valid scopes (dry run: %s)",
				async (dryRun) => {
					for (const [flags, expected] of [
						[[], undefined],
						[[flag("type"), "default"], { type: "default" }],
						[
							[flag("type"), "datasets", flag("ids"), id],
							{ type: "datasets", dataset_ids: [id] },
						],
						[
							[
								flag("type"),
								"datasets",
								flag("ids"),
								...Array<string>(50).fill(id),
							],
							{ type: "datasets", dataset_ids: Array<string>(50).fill(id) },
						],
					] as const) {
						const c = command(files.get(`things/${name}.ts`) ?? "");
						await c.run([name, ...flags, ...(dryRun ? ["--dry-run"] : [])]);
						const body = dryRun
							? c.preview.mock.calls[0]?.[0]?.body
							: c.send.mock.calls[0]?.[1]?.body;
						expect(body).toEqual(
							expected === undefined ? {} : { settings: { scope: expected } }
						);
						if (dryRun) {
							expect(c.send).not.toHaveBeenCalled();
						}
					}
				}
			);
			it.each([false, true])(
				"rejects invalid scopes before preview or send (dry run: %s)",
				async (dryRun) => {
					for (const [flags, error] of [
						[[flag("type"), "datasets"], /dataset_ids.*required/],
						[
							[flag("type"), "default", flag("ids"), id],
							/dataset_ids.*not allowed/,
						],
						[[flag("ids"), id], /settings-scope-type.*required/],
						[
							[
								flag("type"),
								"datasets",
								flag("ids"),
								...Array<string>(51).fill(id),
							],
							/at most 50/,
						],
					] as const) {
						const c = command(files.get(`things/${name}.ts`) ?? "");
						await expect(
							c.run([name, ...flags, ...(dryRun ? ["--dry-run"] : [])])
						).rejects.toThrow(error);
						expect(c.send).not.toHaveBeenCalled();
						expect(c.preview).not.toHaveBeenCalled();
					}
				}
			);
			it.each([false, true])(
				"keeps complete --body input available (dry run: %s)",
				async (dryRun) => {
					const c = command(files.get(`things/${name}.ts`) ?? "");
					const body = {
						settings: { scope: { type: "datasets", dataset_ids: [id] } },
					};
					await c.run([
						name,
						"--body",
						JSON.stringify(body),
						...(dryRun ? ["--dry-run"] : []),
					]);
					expect(
						dryRun
							? c.preview.mock.calls[0]?.[0]?.body
							: c.send.mock.calls[0]?.[1]?.body
					).toEqual(body);
				}
			);
			it.each([false, true])(
				"lets --body bypass projected union validation (dry run: %s)",
				async (dryRun) => {
					const c = command(files.get(`things/${name}.ts`) ?? "");
					const body = { settings: { scope: { type: "datasets" } } };
					await c.run([
						name,
						"--body",
						JSON.stringify(body),
						...(dryRun ? ["--dry-run"] : []),
					]);
					expect(
						dryRun
							? c.preview.mock.calls[0]?.[0]?.body
							: c.send.mock.calls[0]?.[1]?.body
					).toEqual(body);
				}
			);
		});
	}
);

describe.each([false, true])("outer union (at root: %s)", (root) => {
	let files: Map<string, string>;
	beforeAll(() => {
		const outer = {
			oneOf: [
				{
					type: "object",
					additionalProperties: false,
					required: ["scope"],
					properties: { scope: scope(false) },
				},
				{
					type: "object",
					additionalProperties: false,
					required: ["fallback"],
					properties: {
						fallback: { type: "string" },
						scope: {
							type: "object",
							additionalProperties: false,
							required: ["type"],
							properties: {
								type: { type: "string", enum: ["default", "datasets"] },
							},
						},
					},
				},
			],
		};
		files = generate(
			root ? outer : { type: "object", properties: { settings: outer } }
		);
	});
	for (const name of ["create", "update"]) {
		it.each([false, true])(
			`${name} preserves outer alternatives (dry run: %s)`,
			async (dryRun) => {
				const prefix = root ? "--" : "--settings-";
				for (const [flags, expected] of [
					[[`${prefix}scope-type`, "default"], { scope: { type: "default" } }],
					[
						[`${prefix}scope-type`, "datasets", `${prefix}scope-ids`, id],
						{ scope: { type: "datasets", dataset_ids: [id] } },
					],
					[
						[`${prefix}fallback`, "chosen", `${prefix}scope-type`, "datasets"],
						{ fallback: "chosen", scope: { type: "datasets" } },
					],
				] as const) {
					const c = command(files.get(`things/${name}.ts`) ?? "");
					await c.run([name, ...flags, ...(dryRun ? ["--dry-run"] : [])]);
					expect(
						dryRun
							? c.preview.mock.calls[0]?.[0]?.body
							: c.send.mock.calls[0]?.[1]?.body
					).toEqual(root ? expected : { settings: expected });
				}
			}
		);
		it.each([false, true])(
			`${name} rejects invalid nested branches (dry run: %s)`,
			async (dryRun) => {
				const prefix = root ? "--" : "--settings-";
				const c = command(files.get(`things/${name}.ts`) ?? "");
				await expect(
					c.run([
						name,
						`${prefix}scope-type`,
						"datasets",
						...(dryRun ? ["--dry-run"] : []),
					])
				).rejects.toThrow(root ? /Invalid request body/ : /Invalid settings/);
				expect(c.send).not.toHaveBeenCalled();
				expect(c.preview).not.toHaveBeenCalled();
			}
		);
	}
});

describe("tagged union detection", () => {
	it.each([
		[
			"overlapping enums",
			{
				oneOf: [
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a"] } },
					},
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a", "b"] } },
					},
				],
			},
		],
		[
			"optional selector",
			{
				oneOf: [
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a"] } },
					},
					{ type: "object", properties: { type: { enum: ["b"] } } },
				],
			},
		],
		[
			"untagged objects",
			{
				oneOf: [
					{ type: "object", properties: { name: { type: "string" } } },
					{ type: "object", properties: { id: { type: "string" } } },
				],
			},
		],
		[
			"non-object member",
			{
				oneOf: [
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a"] } },
					},
					{ type: "string" },
				],
			},
		],
		[
			"nonexclusive union",
			{
				anyOf: [
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a"] } },
					},
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["b"] } },
					},
				],
			},
		],
		[
			"single member",
			{
				oneOf: [
					{
						type: "object",
						required: ["type"],
						properties: { type: { enum: ["a"] } },
					},
				],
			},
		],
	])("leaves %s without tagged validation", (_name, selection) => {
		const files = generate({
			type: "object",
			properties: { label: { type: "string" }, scope: selection },
		});
		for (const name of ["create", "update"]) {
			expect(files.get(`things/${name}.ts`)).not.toContain(
				"validateBodyUnions"
			);
		}
	});
	it.each([false, true])(
		"validates boolean selectors (dry run: %s)",
		async (dryRun) => {
			const files = generate({
				type: "object",
				properties: {
					scope: {
						oneOf: [
							{
								type: "object",
								additionalProperties: false,
								required: ["enabled"],
								properties: { enabled: { type: "boolean", enum: [false] } },
							},
							{
								type: "object",
								additionalProperties: false,
								required: ["enabled", "ids"],
								properties: {
									enabled: { type: "boolean", enum: [true] },
									ids: { type: "array", items: { type: "string" } },
								},
							},
						],
					},
				},
			});
			for (const name of ["create", "update"]) {
				for (const [flags, expected] of [
					[["--scope-enabled=false"], { enabled: false }],
					[
						["--scope-enabled", "--scope-ids", id],
						{ enabled: true, ids: [id] },
					],
				] as const) {
					const c = command(files.get(`things/${name}.ts`) ?? "");
					await c.run([name, ...flags, ...(dryRun ? ["--dry-run"] : [])]);
					expect(
						dryRun
							? c.preview.mock.calls[0]?.[0]?.body
							: c.send.mock.calls[0]?.[1]?.body
					).toEqual({ scope: expected });
				}
				const c = command(files.get(`things/${name}.ts`) ?? "");
				await expect(
					c.run([name, "--scope-enabled", ...(dryRun ? ["--dry-run"] : [])])
				).rejects.toThrow(/ids.*required/);
				expect(c.send).not.toHaveBeenCalled();
				expect(c.preview).not.toHaveBeenCalled();
			}
		}
	);
});
