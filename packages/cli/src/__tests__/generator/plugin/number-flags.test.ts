import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { builderLines } from "../../../../generator/plugin/emit/builder.js";
import { imports } from "../../../../generator/plugin/emit/handler.js";
import * as bodyParser from "../../../lib/body-parser.js";
import { finiteNumber } from "../../../lib/input-validation.js";
import {
	bodyParam,
	context,
	generateFiles,
	method,
	operation,
} from "../../helpers/cli-plugin.js";
import { sandboxDryRun } from "../../helpers/sandbox-dry-run.js";
import type { MultipartField } from "../../../../generator/plugin/operation.js";

const ok = {
	"200": {
		description: "OK",
		content: { "application/json": { schema: { type: "object" } } },
	},
};
const thingId = {
	name: "thing_id",
	in: "path",
	required: true,
	schema: { type: "string" },
};

function setup(code: string) {
	const send = vi.fn(
		async (_operation: unknown, _request: unknown) => undefined
	);
	const { preview: formatDryRun, client, globals } = sandboxDryRun({ send });
	const source = stripTypeScriptTypes(
		code
			.slice(code.indexOf("function builder"))
			.replace("export default command;", "command;")
	);
	const command = new Script(source).runInNewContext({
		...bodyParser,
		finiteNumber,
		URLSearchParams,
		operation: {},
		createCommandClient: async () => client,
		...globals,
		formatOutput: () => {},
		runWithTelemetry: (
			_meta: unknown,
			_argv: unknown,
			task: () => Promise<void>
		) => task(),
		withProgress: (_label: string, task: () => Promise<unknown>) => task(),
	}) as CommandModule;
	return {
		send,
		formatDryRun,
		run: async (args: string[]) =>
			yargs(["save", ...args])
				.exitProcess(false)
				.command(command)
				.strict()
				.fail((message, error) => {
					throw error ?? new Error(message);
				})
				.parseAsync(),
	};
}

describe("generated number inputs", () => {
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles({
			openapi: "3.0.3",
			info: { title: "Number flags", version: "1" },
			paths: {
				"/things/{thing_id}": {
					get: {
						operationId: "getThing",
						summary: "Get a thing",
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "get",
						parameters: [
							thingId,
							{ name: "label", in: "query", schema: { type: "string" } },
						],
						responses: ok,
					},
					post: {
						operationId: "saveThing",
						summary: "Save a thing",
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "save",
						"x-forge-params": { count: { positional: true } },
						parameters: [
							thingId,
							{ name: "limit", in: "query", schema: { type: "integer" } },
						],
						requestBody: {
							required: true,
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/Input" },
								},
							},
						},
						responses: ok,
					},
				},
			},
			components: {
				schemas: {
					Input: {
						type: "object",
						required: ["count"],
						properties: {
							count: { type: "number" },
							weight: { type: "number" },
							label: { type: "string" },
							retry: {
								type: "object",
								properties: { delay: { type: "number", nullable: true } },
							},
						},
					},
				},
			},
		});
	});
	const save = () => files.get("things/save.ts") ?? "";
	const flag = (name: string) => ({
		label: `--${name}`,
		args: (value: string) => ["thing-1", "3", `--${name}=${value}`],
	});
	const inputs = [
		{ label: "<count>", args: (value: string) => ["thing-1", value] },
		flag("limit"),
		flag("weight"),
		flag("retry-delay"),
	];

	it("coerces exactly the number inputs, naming each as users type it", () => {
		const code = save();
		expect(code).toContain("from '#lib/input-validation.js'");
		const labels = [...code.matchAll(/finiteNumber\("([^"]+)"\)/g)].map(
			([, label]) => label
		);
		expect(labels).toHaveLength(inputs.length);
		expect(labels).toEqual(
			expect.arrayContaining(inputs.map(({ label }) => label))
		);
		expect(files.get("things/get.ts")).not.toContain("finiteNumber");
	});

	it("sends finite numbers", async () => {
		const { run, send } = setup(save());
		await run([
			"thing-1",
			"3",
			"--limit",
			"10",
			"--weight",
			"1.5",
			"--retry-delay",
			"0",
		]);
		expect(send).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({
				body: { count: 3, weight: 1.5, retry: { delay: 0 } },
				limit: 10,
			})
		);
	});

	describe.each(inputs)("$label", ({ label, args }) => {
		// Typos parse as NaN. `Infinity`, as if asking for no limit, parses as
		// a number, which JSON would send as null too.
		it.each(["30s", "1,5", "Infinity"])(
			"rejects %s before a request or dry run",
			async (value) => {
				for (const dryRun of [false, true]) {
					const { run, send, formatDryRun } = setup(save());
					await expect(
						run([...args(value), ...(dryRun ? ["--dry-run"] : [])])
					).rejects.toThrow(`${label} expects a finite number.`);
					expect(send).not.toHaveBeenCalled();
					expect(formatDryRun).not.toHaveBeenCalled();
				}
			}
		);
	});

	it("rejects a repeated or valueless number flag", async () => {
		const { run, send } = setup(save());
		await expect(
			run(["thing-1", "3", "--weight", "1", "--weight", "2"])
		).rejects.toThrow("--weight must be provided once.");
		await expect(run(["thing-1", "3", "--weight"])).rejects.toThrow(
			"--weight expects a finite number."
		);
		expect(send).not.toHaveBeenCalled();
	});
});

describe("multipart number fields", () => {
	const field = (
		name: string,
		type: MultipartField["type"]
	): MultipartField => ({
		name,
		type,
		isBinary: false,
		readOnly: false,
		description: `${name} field`,
	});
	const ctx = (bodyType: string) =>
		context(
			method("upload", "things.upload"),
			"things",
			operation("post", "/things", {
				hasRequestBody: true,
				requestContentTypes: ["application/json", "multipart/form-data"],
				bodyParams: [bodyParam("shared", bodyType, ["shared"])],
				multipart: {
					fields: [field("shared", "number"), field("ttl", "number")],
					payloadField: "file",
				},
			})
		);

	it("coerces a form field's own number flag once", () => {
		const code = builderLines(ctx("number")).join("\n");
		expect(code.match(/finiteNumber\("--ttl"\)/g)).toHaveLength(1);
		expect(code.match(/finiteNumber\("--shared"\)/g)).toHaveLength(1);
		expect(imports(ctx("number")).render()).toContainEqual(
			expect.stringMatching(
				/^import \{ [^}]*\bfiniteNumber\b[^}]* \} from '#lib\/input-validation\.js';$/
			)
		);
	});

	it("leaves a form field to the body flag it shares", () => {
		const code = builderLines(ctx("string")).join("\n");
		expect(code).not.toContain('finiteNumber("--shared")');
		expect(code).toContain('finiteNumber("--ttl")');
	});
});
