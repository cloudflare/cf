import { beforeAll, describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

type Json = Record<string, unknown>;

const defaultSchema = {
	type: "object",
	required: ["settings", "limit"],
	properties: {
		enabled: { type: "boolean", default: false },
		retries: { type: "integer", default: 0 },
		label: { type: "string", default: "" },
		limit: { type: "integer", default: 10 },
		settings: {
			type: "object",
			properties: { enabled: { type: "boolean", default: true } },
		},
		tags: { type: "array", items: { type: "string" }, default: [] },
		labels: {
			type: "object",
			additionalProperties: { type: "string" },
			default: {},
		},
		threshold: {
			oneOf: [{ type: "string" }, { type: "number" }],
			default: 0,
		},
	},
};

const discriminatorSchema = {
	discriminator: { propertyName: "kind" },
	oneOf: ["a", "b"].map((kind) => ({
		type: "object",
		required: ["kind"],
		properties: {
			kind: { type: "string", enum: [kind], default: kind },
			enabled: { type: "boolean", default: false },
		},
	})),
};

const conflictingSchema = {
	oneOf: [
		{
			type: "object",
			required: ["certificate_id"],
			properties: {
				certificate_id: {
					type: "string",
					"x-fern-property-name": "certificateId",
					default: "default-certificate",
				},
			},
		},
		{
			type: "object",
			required: ["token"],
			properties: { token: { type: "string", default: "default-token" } },
		},
	],
};

const repeatedAndJsonSchema = {
	type: "object",
	properties: {
		tags: { type: "array", items: { type: "string" } },
		entries: {
			type: "array",
			items: { type: "object", properties: { name: { type: "string" } } },
		},
		labels: { type: "object", additionalProperties: { type: "string" } },
	},
};

const methods = ["post", "patch", "put"] as const;
const updateMethods = ["patch", "put"] as const;

function fixture(
	name: string,
	httpMethod: string,
	schema: Json,
	overrides: Json = {}
) {
	return [
		`/things/${name}`,
		{
			[httpMethod]: {
				"x-fern-sdk-group-name": "things",
				"x-fern-sdk-method-name": name,
				summary: "Save a thing",
				"x-forge-params": { page: { default: 1 }, ...overrides },
				parameters: [
					{ name: "page", in: "query", schema: { type: "integer" } },
					{
						name: "sort",
						in: "query",
						schema: { type: "string", default: "name" },
					},
					{
						name: "strategy",
						in: "query",
						required: true,
						schema: { type: "string", default: "auto" },
					},
				],
				requestBody: { content: { "application/json": { schema } } },
				responses: {
					"200": {
						description: "OK",
						content: { "application/json": { schema: { type: "object" } } },
					},
				},
			},
		},
	] as const;
}

let files: Map<string, string>;
beforeAll(() => {
	files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Default metadata", version: "1" },
		paths: Object.fromEntries([
			...methods.map((method) =>
				fixture(`defaults-${method}`, method, defaultSchema)
			),
			...updateMethods.map((method) =>
				fixture(`discriminator-${method}`, method, discriminatorSchema)
			),
			fixture("conflicting", "post", conflictingSchema),
			fixture("repeated-and-json", "post", repeatedAndJsonSchema, {
				tags: { default: ["default-tag"] },
				entries: { default: [{ name: "default-entry" }] },
				labels: { default: { name: "default-label" } },
			}),
		]),
	});
});

function generatedCommand(name: string) {
	const metadata = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	};
	const command = metadata.commands.find(
		(c) => c.command === `cf things ${name}`
	);
	const code = files.get(`things/${name}.ts`);
	if (command === undefined || code === undefined) {
		throw new Error(`Missing generated things ${name} command`);
	}
	return { command, code };
}

function expectDefault(
	generated: ReturnType<typeof generatedCommand>,
	flag: string,
	value: unknown
) {
	const metadata = generated.command.options.find((o) => o.name === flag);
	const match = generated.code.match(
		new RegExp(`\\.option\\('${flag}', (\\{[^\\n]*\\})\\)`)
	);
	expect(metadata, `metadata for --${flag}`).toBeDefined();
	expect(match, `builder for --${flag}`).not.toBeNull();
	const builder = JSON.parse(match?.[1] ?? "") as Json;
	expect(builder).not.toHaveProperty("default");
	if (value === undefined) {
		expect(metadata).not.toHaveProperty("default");
		expect(builder).not.toHaveProperty("defaultDescription");
	} else {
		expect(metadata).toHaveProperty("default", value);
		expect(builder).toHaveProperty("defaultDescription", JSON.stringify(value));
	}
}

describe("command metadata defaults", () => {
	it.each(methods)(
		"only advertises optional defaults for %s commands",
		(httpMethod) => {
			const generated = generatedCommand(`defaults-${httpMethod}`);
			expectDefault(generated, "enabled", false);
			expectDefault(generated, "retries", 0);
			expectDefault(generated, "label", "");
			expectDefault(generated, "settings-enabled", true);
			expectDefault(generated, "tags", []);
			expectDefault(generated, "labels", {});
			expectDefault(generated, "threshold", 0);
			expectDefault(generated, "page", 1);
			expectDefault(generated, "sort", "name");
			expectDefault(generated, "limit", undefined);
			expectDefault(generated, "strategy", undefined);
			expect(generated.code).toContain("--limit is required");
			expect(generated.code).toMatch(
				/\.option\('strategy', \{[^\n]*"demandOption":true/
			);
		}
	);

	it.each(updateMethods)(
		"does not default a required discriminator for %s bodies",
		(httpMethod) => {
			const generated = generatedCommand(`discriminator-${httpMethod}`);
			expectDefault(generated, "kind", undefined);
			expectDefault(generated, "enabled", false);
		}
	);

	it("only advertises defaults on both sides of conflicting flags", () => {
		const generated = generatedCommand("conflicting");
		expectDefault(generated, "certificate-id", "default-certificate");
		expectDefault(generated, "token", "default-token");
	});

	it("only advertises defaults for repeated and JSON-valued flags", () => {
		const generated = generatedCommand("repeated-and-json");
		expectDefault(generated, "tags", ["default-tag"]);
		expectDefault(generated, "entries", [{ name: "default-entry" }]);
		expectDefault(generated, "labels", { name: "default-label" });
	});
});
