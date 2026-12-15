import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { builderLines } from "../../../../generator/plugin/emit/builder.js";
import { imports } from "../../../../generator/plugin/emit/handler.js";
import * as bodyParser from "../../../lib/body-parser.js";
import { finiteNumber, finiteNumbers } from "../../../lib/input-validation.js";
import {
	bodyParam,
	context,
	generateFiles,
	method,
	operation,
} from "../../helpers/cli-plugin.js";
import type { MultipartField } from "../../../../generator/plugin/operation.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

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
	const send = vi.fn(async () => undefined);
	const formatDryRun = vi.fn();
	const source = stripTypeScriptTypes(
		code
			.slice(code.indexOf("function builder"))
			.replace("export default command;", "command;")
	);
	const command = new Script(source).runInNewContext({
		...bodyParser,
		finiteNumber,
		finiteNumbers,
		URLSearchParams,
		operation: {},
		createCommandClient: async () => ({ send }),
		formatDryRun,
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

describe("generated number array inputs", () => {
	// cloudflare/cf#860: yargs read these as strings, which JSON sent quoted.
	const spec = (params: Record<string, unknown> = {}) => ({
		openapi: "3.0.3",
		info: { title: "Number arrays", version: "1" },
		paths: {
			"/things": {
				post: {
					operationId: "saveThing",
					summary: "Save a thing",
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "save",
					"x-forge-params": params,
					requestBody: {
						required: true,
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										vector: { type: "array", items: { type: "number" } },
										ports: { type: "array", items: { type: "integer" } },
										tags: { type: "array", items: { type: "string" } },
									},
								},
							},
						},
					},
					responses: ok,
				},
			},
		},
	});
	let files: Map<string, string>;
	beforeAll(() => {
		files = generateFiles(spec());
	});
	const save = () => files.get("things/save.ts") ?? "";

	it("sends and previews each value as a number", async () => {
		const args = [
			"--vector",
			"0.1",
			"-0.2",
			"3",
			"--ports",
			"80",
			"--ports",
			"443",
			"--tags",
			"1",
			"2",
		];
		const body = { vector: [0.1, -0.2, 3], ports: [80, 443], tags: ["1", "2"] };
		const { run, send, formatDryRun } = setup(save());
		await run(args);
		expect(send).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ body })
		);
		await run([...args, "--dry-run"]);
		expect(formatDryRun).toHaveBeenCalledWith(
			expect.objectContaining({ body })
		);
	});

	it.each(["abc", "1,5", "Infinity", "[0.1,0.2]"])(
		"rejects %s before a request or dry run",
		async (value) => {
			for (const dryRun of [false, true]) {
				const { run, send, formatDryRun } = setup(save());
				await expect(
					run(["--vector", "1", value, ...(dryRun ? ["--dry-run"] : [])])
				).rejects.toThrow("--vector expects finite numbers.");
				expect(send).not.toHaveBeenCalled();
				expect(formatDryRun).not.toHaveBeenCalled();
			}
		}
	);

	it("lists number arrays as numbers in metadata", () => {
		const { commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
			commands: CommandMeta[];
		};
		const options = commands.find(
			(c) => c.command === "cf things save"
		)?.options;
		const type = (name: string) =>
			options?.find((option) => option.name === name)?.type;
		expect(type("vector")).toBe("number");
		expect(type("ports")).toBe("number");
		expect(type("tags")).toBe("string");
	});

	it("parses a positional number array as numbers", async () => {
		const code =
			generateFiles(spec({ vector: { positional: true } })).get(
				"things/save.ts"
			) ?? "";
		expect(code).toContain('finiteNumbers("<vector>")');
		const { run, send } = setup(code);
		await run(["0.5", "1"]);
		expect(send).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ body: { vector: [0.5, 1] } })
		);
		await expect(run(["0.5", "x"])).rejects.toThrow(
			"<vector> expects finite numbers."
		);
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
