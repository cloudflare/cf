import { beforeAll, describe, expect, it } from "vite-plus/test";
import { preservePathParameterAllowReserved } from "../../../../generator/openapi.js";
import { generateFiles } from "../../helpers/cli-plugin.js";

const responses = { "200": { description: "OK" } };
const spec = {
	openapi: "3.0.3",
	info: { title: "Allow-reserved parameters", version: "1" },
	components: {
		parameters: {
			ObjectKey: {
				name: "object_key",
				in: "path",
				required: true,
				allowReserved: true,
				schema: { type: "string" },
			},
		},
	},
	paths: {
		"/accounts/{account_id}/buckets/{bucket_name}/objects/{object_key}": {
			parameters: [
				{
					name: "account_id",
					in: "path",
					required: true,
					schema: { type: "string" },
				},
				{
					name: "bucket_name",
					in: "path",
					required: true,
					schema: { type: "string" },
				},
			],
			delete: {
				"x-fern-sdk-group-name": "things",
				"x-fern-sdk-method-name": "delete",
				description: "Delete an object",
				"x-forge-params": {
					object_key: { description: "The object key" },
				},
				parameters: [
					{ $ref: "#/components/parameters/ObjectKey" },
					{
						name: "filter",
						in: "query",
						allowReserved: true,
						schema: { type: "string" },
					},
					// A header parameter keeps the command on the passthrough
					// request path, as the R2 object commands are.
					{
						name: "cf-jurisdiction",
						in: "header",
						schema: { type: "string" },
					},
				],
				responses,
			},
		},
	},
};

let files: Map<string, string>;
beforeAll(() => {
	preservePathParameterAllowReserved(spec);
	files = generateFiles(spec);
}, 60_000);

describe("allowReserved path parameters", () => {
	it("copies allowReserved into x-forge-params, keeping other overrides", () => {
		const operation =
			spec.paths[
				"/accounts/{account_id}/buckets/{bucket_name}/objects/{object_key}"
			].delete;
		expect(operation["x-forge-params"]).toEqual({
			object_key: { description: "The object key", allowReserved: true },
		});
	});

	it("encodes the value segment by segment in the request and dry run", () => {
		const code = files.get("things/delete.ts") ?? "";
		const segmentEncoded =
			'String(argv["object-key"]).split("/").map((segment) => encodeURIComponent(segment)).join("/")';
		// Once for the dry-run URL, once for the request path.
		expect(code.split(segmentEncoded)).toHaveLength(3);
		expect(code).not.toContain(
			'encodeURIComponent(String(argv["object-key"]))'
		);
		// A parameter without allowReserved still encodes as one segment.
		expect(code).toContain('encodeURIComponent(String(argv["bucket-name"]))');
	});

	it("encodes the value segment by segment in the typed operation", () => {
		const module = files.get("_operations/things/delete.ts") ?? "";
		expect(module).toContain('import { path, pathSegments } from "#api";');
		expect(module).toContain("${pathSegments(request.object_key)}");
		expect(module).toContain("${request.bucket_name}");
	});
});
