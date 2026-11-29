import { beforeAll, describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

type Json = Record<string, unknown>;

const defaultSchema = {
	type: "object",
	required: ["settings"],
	properties: {
		enabled: { type: "boolean", default: false },
		retries: { type: "integer", default: 0 },
		label: { type: "string", default: "" },
		settings: {
			type: "object",
			properties: { enabled: { type: "boolean", default: true } },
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
	for (const option of [metadata, builder]) {
		if (value === undefined) {
			expect(option).not.toHaveProperty("default");
		} else {
			expect(option).toHaveProperty("default", value);
		}
	}
}

describe("command metadata defaults", () => {
	it.each(methods)(
		"matches the defaults applied by the %s command builder",
		(httpMethod) => {
			const generated = generatedCommand(`defaults-${httpMethod}`);
			const create = httpMethod === "post";
			expectDefault(generated, "enabled", create ? false : undefined);
			expectDefault(generated, "retries", create ? 0 : undefined);
			expectDefault(generated, "label", create ? "" : undefined);
			expectDefault(generated, "settings-enabled", create ? true : undefined);
			expectDefault(generated, "page", 1);
		}
	);

	it.each(updateMethods)(
		"retains the discriminator default for %s bodies",
		(httpMethod) => {
			const generated = generatedCommand(`discriminator-${httpMethod}`);
			expectDefault(generated, "kind", "a");
			expectDefault(generated, "enabled", undefined);
		}
	);

	it("omits defaults on both sides of conflicting flags", () => {
		const generated = generatedCommand("conflicting");
		expectDefault(generated, "certificate-id", undefined);
		expectDefault(generated, "token", undefined);
	});

	it("omits defaults for repeated and JSON-valued flags", () => {
		const generated = generatedCommand("repeated-and-json");
		for (const flag of ["tags", "entries", "labels"]) {
			expectDefault(generated, flag, undefined);
		}
	});
});
