import { beforeAll, describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

type Json = Record<string, unknown>;

function generate(bodies: Record<string, Json>) {
	return generateFiles({
		openapi: "3.0.3",
		info: { title: "Variant descriptions", version: "1" },
		components: {
			schemas: {
				First: { type: "string", description: " \nFirst description.\t " },
				Second: { type: "string", description: "\tSecond description.\n" },
			},
		},
		paths: Object.fromEntries(
			Object.entries(bodies).map(([name, schema]) => [
				`/things/${name}`,
				{
					post: {
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": name,
						summary: "Create a thing",
						requestBody: { content: { "application/json": { schema } } },
						responses: { "200": { description: "OK" } },
					},
				},
			])
		),
	});
}

function getCommand(files: ReturnType<typeof generate>, name: string) {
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

function option(generated: ReturnType<typeof getCommand>, flag: string) {
	const metadata = generated.command.options.find((o) => o.name === flag);
	const match = generated.code.match(
		new RegExp(`\\.option\\('${flag}', (\\{[^\\n]*\\})\\)`)
	);
	expect(metadata, `metadata for --${flag}`).toBeDefined();
	expect(match, `builder for --${flag}`).not.toBeNull();
	const builder = JSON.parse(match?.[1] ?? "") as Json;
	expect(builder["description"]).toBe(metadata?.description);
	return { metadata, builder };
}

const variants = [
	{
		type: "object",
		required: ["target", "value"],
		properties: {
			target: {
				type: "string",
				enum: ["ip"],
				description: "Match an IP address.",
			},
			value: { type: "string", description: "The IP address to match." },
		},
	},
	{
		type: "object",
		required: ["target", "value"],
		properties: {
			target: {
				type: "string",
				enum: ["ip_range"],
				description: "Match an IP range.",
			},
			value: {
				type: "string",
				description: "The IP range. Only /16 and /24 are allowed.",
			},
		},
	},
];

const byLocation = {
	root: { oneOf: variants },
	nested: {
		type: "object",
		properties: { configuration: { oneOf: variants } },
	},
	"shared-object": {
		oneOf: variants.map((variant) => ({
			type: "object",
			properties: { configuration: { allOf: [variant] } },
		})),
	},
};

const otherDescriptions = [
	{ name: "missing", description: undefined },
	{ name: "empty", description: "" },
	{ name: "whitespace", description: "   " },
	{ name: "same", description: "Shared description." },
];

const valueTypes = ["string", "number", "boolean", "array"];

const bodies = {
	...byLocation,
	...Object.fromEntries(
		otherDescriptions.map(({ name, description }) => [
			name,
			{
				oneOf: [description, "Shared description.", description].map(
					(text) => ({
						type: "object",
						properties: { value: { type: "string", description: text } },
					})
				),
			},
		])
	),
	...Object.fromEntries(
		valueTypes.map((type) => [
			type,
			{
				oneOf: [
					"First description.",
					"Second description.",
					"First description.",
				].map((description) => ({
					type: "object",
					properties: {
						value: {
							type,
							description,
							...(type === "array" ? { items: { type: "string" } } : {}),
						},
					},
				})),
			},
		])
	),
	grouped: {
		oneOf: [
			["first", " First description.\n"],
			["second", "Second description."],
			["third", "\tFirst description. "],
			["fourth", ""],
		].map(([value, description]) => ({
			type: "object",
			properties: { selection: { type: "string", enum: [value], description } },
		})),
	},
	partial: {
		oneOf: [
			{
				type: "object",
				properties: { target: { type: "string", enum: ["first"] } },
			},
			{
				type: "object",
				properties: {
					target: {
						type: "string",
						enum: ["second"],
						description: "Only the second choice.",
					},
				},
			},
		],
	},
	references: {
		oneOf: ["First", "Second", "First"].map((name) => ({
			type: "object",
			properties: {
				value: { $ref: `#/components/schemas/${name}` },
				shared: {
					type: "string",
					description: "\n\tShared description.\nSecond line.\n ",
				},
			},
		})),
	},
	"object-alternatives": { anyOf: variants },
};

describe("merged variant descriptions", () => {
	let files: ReturnType<typeof generate>;
	beforeAll(() => {
		files = generate(bodies);
	});

	it.each(Object.keys(byLocation))(
		"preserves enum and scalar descriptions in %s unions",
		(location) => {
			const generated = getCommand(files, location);
			const prefix = location === "root" ? "" : "configuration-";
			const target = option(generated, `${prefix}target`);
			expect(target.builder).toMatchObject({
				choices: ["ip", "ip_range"],
				description:
					"Variant descriptions:\n- `ip`: Match an IP address.\n- `ip_range`: Match an IP range.",
			});
			expect(target.metadata?.required).toBe(location === "root");
			expect(option(generated, `${prefix}value`).builder).toMatchObject({
				description:
					"Variant descriptions:\n- The IP address to match.\n- The IP range. Only /16 and /24 are allowed.",
			});
		}
	);

	it("deduplicates descriptions and groups their enum values in source order", () => {
		const generated = getCommand(files, "grouped");
		expect(option(generated, "selection").builder).toMatchObject({
			choices: ["first", "second", "third", "fourth"],
			description:
				"Variant descriptions:\n- `first`, `third`: First description.\n- `second`: Second description.",
		});
	});

	it("generates the same files on repeated runs", () => {
		expect(generate(bodies)).toEqual(files);
	});

	it.each(otherDescriptions)(
		"keeps one useful description without alternative labels (other: $name)",
		({ name }) => {
			const generated = getCommand(files, name);
			expect(option(generated, "value").builder["description"]).toBe(
				"Shared description."
			);
		}
	);

	it("labels an enum description that covers only some choices", () => {
		const generated = getCommand(files, "partial");
		expect(option(generated, "target").builder).toMatchObject({
			choices: ["first", "second"],
			description: "Variant descriptions:\n- `second`: Only the second choice.",
		});
	});

	it.each(valueTypes)(
		"deduplicates repeated non-enum %s descriptions",
		(type) => {
			const generated = getCommand(files, type);
			expect(option(generated, "value").builder["description"]).toBe(
				"Variant descriptions:\n- First description.\n- Second description."
			);
		}
	);

	it("retains referenced descriptions and normalizes surrounding whitespace", () => {
		const generated = getCommand(files, "references");
		expect(option(generated, "value").builder["description"]).toBe(
			"Variant descriptions:\n- First description.\n- Second description."
		);
		expect(option(generated, "shared").builder["description"]).toBe(
			"Shared description.\nSecond line."
		);
	});

	it("exposes compatible object anyOf flags and retains --body", () => {
		const generated = getCommand(files, "object-alternatives");
		const target = option(generated, "target");
		expect(target.builder).toMatchObject({
			choices: ["ip", "ip_range"],
			description:
				"Variant descriptions:\n- `ip`: Match an IP address.\n- `ip_range`: Match an IP range.",
		});
		expect(target.metadata?.required).toBe(false);
		const value = option(generated, "value");
		expect(value.metadata?.required).toBe(false);
		expect(value.builder["description"]).toBe(
			"Variant descriptions:\n- The IP address to match.\n- The IP range. Only /16 and /24 are allowed."
		);
		expect(generated.command.options).toContainEqual(
			expect.objectContaining({ name: "body" })
		);
	});
});
