import { describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

function usage(content: Record<string, unknown>): CommandMeta {
	const files = generateFiles({
		openapi: "3.0.3",
		info: { title: "File positionals", version: "1" },
		paths: {
			"/things": {
				post: {
					operationId: "uploadThing",
					summary: "Upload a thing",
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "upload",
					"x-forge-params": { name: { positional: true } },
					requestBody: { required: true, content },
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
	const { commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	};
	return commands[0] as CommandMeta;
}

const fields = {
	type: "object",
	required: ["name"],
	properties: {
		name: { type: "string", description: "The name." },
		label: { type: "string" },
	},
};

describe("body positionals that --file waives", () => {
	it("waives them where --file replaces a JSON body", () => {
		expect(
			usage({
				"application/json": { schema: fields },
				"application/octet-stream": {
					schema: { type: "string", format: "binary" },
				},
			})
		).toMatchObject({
			usage: "cf things upload [name] [options]",
			arguments: [
				{
					name: "name",
					required: false,
					description: "The name. Required unless --file is set.",
				},
			],
		});
	});

	it("keeps them where --file can be one multipart part", () => {
		expect(
			usage({
				"application/json": { schema: fields },
				"multipart/form-data": {
					schema: {
						...fields,
						properties: {
							...fields.properties,
							file: { type: "string", format: "binary" },
						},
					},
				},
				"application/octet-stream": {
					schema: { type: "string", format: "binary" },
				},
			})
		).toMatchObject({
			usage: expect.stringMatching(/^cf things upload <name>/),
			arguments: [{ name: "name", required: true, description: "The name." }],
		});
	});
});
