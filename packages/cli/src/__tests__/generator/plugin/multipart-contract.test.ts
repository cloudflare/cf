import { describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";

/**
 * A multipart operation that, like Browser Run's watermark upload, requires a
 * `metadata` part to be sent as `application/json` and takes an optional
 * `logo` file. See cloudflare/cf#1107.
 */
function document(method: "post" | "put") {
	return {
		openapi: "3.0.3",
		info: { title: "t", version: "1" },
		paths: {
			"/accounts/{account_id}/things/watermarks": {
				[method]: {
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": method === "post" ? "create" : "replace",
					summary: "Upload a watermark",
					parameters: [
						{
							name: "account_id",
							in: "path",
							required: true,
							schema: { type: "string" },
						},
					],
					requestBody: {
						required: true,
						content: {
							"multipart/form-data": {
								schema: {
									type: "object",
									required: ["metadata"],
									properties: {
										logo: { type: "string", format: "binary" },
										metadata: {
											type: "object",
											properties: { name: { type: "string" } },
										},
									},
								},
								encoding: { metadata: { contentType: "application/json" } },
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
		components: { schemas: {} },
	};
}

interface Option {
	name: string;
	required: boolean;
}

describe.each([
	["post", "things/create"],
	["put", "things/replace"],
] as const)("multipart contract of a %s", (method, command) => {
	const files = generateFiles(document(method));
	const code = files.get(`${command}.ts`) ?? "";
	const meta = JSON.parse(files.get("_meta/commands.json") ?? "{}") as {
		commands: { options: Option[] }[];
	};

	it("marks a required part as required", () => {
		const options = meta.commands[0]?.options ?? [];
		expect(options.find((o) => o.name === "metadata")?.required).toBe(true);
	});

	it("sends a part whose encoding is JSON as an application/json part", () => {
		const append = code.match(/formData\.append\(\s*["']metadata["'][\s\S]*?\);/);
		expect(append?.[0]).toContain("application/json");
	});

	it("labels the file input by its wire name in the dry-run preview", () => {
		const preview = code.match(/bodyKind: 'multipart',\s*body: (\{[^\n]*\})/);
		expect(preview?.[1]).toContain('"logo"');
		expect(preview?.[1]).not.toContain('"file"');
	});
});
