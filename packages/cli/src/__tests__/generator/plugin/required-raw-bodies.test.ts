import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it, vi } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { queryString } from "../../../api/fetch.js";
import {
	fileSource,
	readFileForFlag,
	readFileForFlagAsPart,
	readMultipartFile,
} from "../../../lib/input-validation.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import { sandboxDryRun } from "../../helpers/sandbox-dry-run.js";

function setup(files: Map<string, string>, name = "update") {
	const source = stripTypeScriptTypes(files.get(`things/${name}.ts`) ?? "")
		.replace(/^import[\s\S]*?;\n/gm, "")
		.replace("export default command;", "command;");
	const send = vi.fn(
		async (_operation: unknown, _request: unknown) => undefined
	);
	const requestApi = vi.fn(
		async (
			_client: unknown,
			_method: string,
			_path: string,
			_options: { body?: unknown; headers?: Record<string, string> }
		) => undefined
	);
	const { preview, client, globals } = sandboxDryRun({ send, requestApi });
	const createCommandClient = vi.fn(async () => client);
	const formatOutput = vi.fn();
	const command = new Script(source).runInNewContext({
		Blob,
		FormData,
		URLSearchParams,
		queryString,
		operation: {},
		createCommandClient,
		getAccountId: async () => "account",
		readFileForFlag,
		readFileForFlagAsPart,
		readMultipartFile,
		formatOutput,
		...globals,
		withProgress: async (_label: string, task: () => Promise<unknown>) =>
			task(),
		runWithTelemetry: (
			_info: unknown,
			_argv: unknown,
			task: () => Promise<void>
		) => task(),
	}) as CommandModule;
	const run = (flags: string[] = []) =>
		yargs([name, ...flags])
			.exitProcess(false)
			.command(command)
			.strict()
			.fail((message, error) => {
				throw error ?? new Error(message);
			})
			.parseAsync();
	return {
		run,
		client,
		createCommandClient,
		requestApi,
		send,
		formatOutput,
		preview,
	};
}

describe.each(["text/plain", "application/octet-stream"])(
	"required %s bodies",
	(contentType) => {
		runInTempDir();
		const endpoint = (name: string, required: boolean) => ({
			"x-fern-sdk-group-name": "things",
			"x-fern-sdk-method-name": name,
			summary: "Update a thing",
			parameters: [
				{
					name: "account_id",
					in: "path",
					required: true,
					schema: { type: "string" },
				},
			],
			requestBody: {
				required,
				content: {
					[contentType]: { schema: { $ref: "#/components/schemas/Value" } },
				},
			},
			responses: {
				"200": {
					description: "OK",
					content: { "application/json": { schema: { type: "object" } } },
				},
			},
		});
		const files = generateFiles({
			openapi: "3.0.3",
			info: { title: "Raw bodies", version: "1" },
			paths: {
				"/accounts/{account_id}/things": {
					put: endpoint("update", true),
					patch: endpoint("edit", false),
				},
			},
			components: { schemas: { Value: { type: "string" } } },
		});

		it("rejects missing input before authentication, requests, or success output", async () => {
			const { run, createCommandClient, requestApi, send, formatOutput } =
				setup(files);
			await expect(run()).rejects.toThrow("--body or --file is required");
			expect(createCommandClient).not.toHaveBeenCalled();
			expect(requestApi).not.toHaveBeenCalled();
			expect(send).not.toHaveBeenCalled();
			expect(formatOutput).not.toHaveBeenCalled();
		});

		it.each(["preview", ""])(
			"sends the explicit inline body %j",
			async (body) => {
				const { run, requestApi, client, send } = setup(files);
				await run(["--body", body]);
				expect(requestApi).toHaveBeenCalledExactlyOnceWith(
					client,
					"PUT",
					"/accounts/account/things",
					{ body, headers: { "Content-Type": contentType } }
				);
				expect(send).not.toHaveBeenCalled();
			}
		);

		it("sends a file supplied through --file", async () => {
			await seed({ "body value.txt": "preview" });
			const { run, requestApi, client, send } = setup(files);
			await run(["--file", "body value.txt"]);
			expect(requestApi).toHaveBeenCalledExactlyOnceWith(
				client,
				"PUT",
				"/accounts/account/things",
				{
					body: Buffer.from("preview"),
					headers: { "Content-Type": contentType },
				}
			);
			expect(send).not.toHaveBeenCalled();
		});

		it("uses the file when --file and --body are both supplied", async () => {
			await seed({ "body value.txt": "preview" });
			const { run, requestApi, client, send } = setup(files);
			await run(["--file", "body value.txt", "--body", "@missing.txt"]);
			expect(requestApi).toHaveBeenCalledExactlyOnceWith(
				client,
				"PUT",
				"/accounts/account/things",
				{
					body: Buffer.from("preview"),
					headers: { "Content-Type": contentType },
				}
			);
			expect(send).not.toHaveBeenCalled();
		});

		it("rejects a dry run without required input before authentication", async () => {
			const { run, createCommandClient, requestApi, send, preview } =
				setup(files);
			await expect(run(["--dry-run"])).rejects.toThrow(
				"--body or --file is required"
			);
			expect(preview).not.toHaveBeenCalled();
			expect(createCommandClient).not.toHaveBeenCalled();
			expect(requestApi).not.toHaveBeenCalled();
			expect(send).not.toHaveBeenCalled();
		});

		it("previews a --file body during a dry run", async () => {
			await seed({ "body.txt": "preview" });
			const { run, requestApi, preview } = setup(files);
			await run(["--dry-run", "--file", "body.txt"]);
			expect(preview).toHaveBeenCalledExactlyOnceWith({
				body: Buffer.from("preview"),
				headers: { "Content-Type": contentType },
			});
			const body = preview.mock.calls[0]?.[0]?.body as Buffer;
			expect(fileSource(body)).toBe("body.txt");
			expect(requestApi).not.toHaveBeenCalled();
		});

		it("fails a dry run like the real command when the --file is missing", async () => {
			const { run, requestApi, preview } = setup(files);
			await expect(run(["--dry-run", "--file", "body.txt"])).rejects.toThrow(
				"Cannot read invalid or empty file: body.txt"
			);
			expect(preview).not.toHaveBeenCalled();
			expect(requestApi).not.toHaveBeenCalled();
		});

		it("sends an @-prefixed --body as literal text", async () => {
			await seed({ "body value.txt": "contents" });
			const { run, requestApi, client } = setup(files);
			await run(["--body", "@body value.txt"]);
			expect(requestApi).toHaveBeenCalledExactlyOnceWith(
				client,
				"PUT",
				"/accounts/account/things",
				{
					body: "@body value.txt",
					headers: { "Content-Type": contentType },
				}
			);
		});

		it("does not import the JSON body parser", () => {
			expect(files.get("things/update.ts")).not.toContain("parseBody");
		});

		it("rejects an empty file path before making a request", async () => {
			const { run, requestApi, send, formatOutput } = setup(files);
			await expect(run(["--file", ""])).rejects.toThrow(
				"Cannot read invalid or empty file:"
			);
			expect(requestApi).not.toHaveBeenCalled();
			expect(send).not.toHaveBeenCalled();
			expect(formatOutput).not.toHaveBeenCalled();
		});

		it.runIf(contentType === "text/plain")(
			"still allows omission when the schema makes the body optional",
			async () => {
				const { run, send, requestApi } = setup(files, "edit");
				await run();
				expect(send).toHaveBeenCalledExactlyOnceWith(
					{},
					{ account_id: "account" }
				);
				expect(requestApi).not.toHaveBeenCalled();
			}
		);
	}
);

describe("mixed raw and multipart bodies", () => {
	runInTempDir();
	const files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Mixed bodies", version: "1" },
		paths: {
			"/things": {
				put: {
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "update",
					summary: "Update a thing",
					parameters: ["tags", "filters"].map((name) => ({
						name,
						in: "query",
						explode: name === "tags",
						schema: { type: "array", items: { type: "string" } },
					})),
					requestBody: {
						required: true,
						content: {
							"application/octet-stream": {
								schema: { $ref: "#/components/schemas/Value" },
							},
							"multipart/form-data": {
								schema: {
									type: "object",
									properties: {
										value: { $ref: "#/components/schemas/Value" },
										metadata: { type: "object", additionalProperties: true },
										note: { type: "string" },
										attachment: { type: "string", format: "binary" },
									},
								},
							},
						},
					},
					responses: { "200": { description: "OK" } },
				},
			},
		},
		components: { schemas: { Value: { type: "string" } } },
	});

	it.each([
		["metadata", "@literal", "@literal"],
		["note", "@literal", "@literal"],
		["attachment", "literal", "file contents"],
	])(
		"keeps --body literal when --%s selects multipart",
		async (flag, value, expected) => {
			await seed({ literal: "file contents" });
			const { run, requestApi, client, send } = setup(files);
			await run([`--${flag}`, value, "--body", "@literal"]);
			expect(requestApi).toHaveBeenCalledExactlyOnceWith(
				client,
				"PUT",
				"/things",
				{ body: expect.any(FormData) }
			);
			const form = requestApi.mock.calls[0]?.[3].body as FormData;
			expect(form.get("value")).toBe("@literal");
			const part = form.get(flag);
			if (flag === "attachment") {
				expect(part).toBeInstanceOf(Blob);
				expect(await (part as Blob).text()).toBe(expected);
			} else {
				expect(part).toBe(expected);
			}
			expect(send).not.toHaveBeenCalled();
		}
	);

	it.each([
		["--file", "literal"],
		["--file", "literal", "--note", "example"],
		["--body", "file contents"],
	])("preserves each query option on the wire for %j", async (...bodyFlags) => {
		await seed({ literal: "file contents" });
		const { run, requestApi } = setup(files);
		await run([
			...bodyFlags,
			"--tags",
			"a/b &c",
			"literal,comma",
			"--filters",
			"one",
			"two",
		]);

		expect(requestApi).toHaveBeenCalledOnce();
		const url = new URL(
			requestApi.mock.calls[0]?.[2] ?? "",
			"https://api.example.test"
		);
		expect(url.pathname).toBe("/things");
		expect(url.searchParams.getAll("tags")).toEqual([
			"a/b &c",
			"literal,comma",
		]);
		expect(url.searchParams.getAll("filters")).toEqual(["one,two"]);
	});
});

describe("multipart bodies", () => {
	runInTempDir();
	const multipartFiles = (
		properties: Record<string, unknown>,
		required: string[]
	) =>
		generateFiles({
			openapi: "3.0.3",
			info: { title: "Multipart bodies", version: "1" },
			paths: {
				"/things": {
					put: {
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "update",
						summary: "Update a thing",
						requestBody: {
							required: true,
							content: {
								"multipart/form-data": {
									schema: { type: "object", properties, required },
								},
							},
						},
						responses: { "200": { description: "OK" } },
					},
				},
			},
		});
	const readOnlyFields = {
		id: { type: "string", readOnly: true },
		snapshot: { type: "string", format: "binary", readOnly: true },
		archives: {
			type: "array",
			items: { type: "string", format: "binary" },
			readOnly: true,
		},
	};

	it("omits read-only text and binary flags and uploads to the writable payload", async () => {
		const files = multipartFiles(
			{
				...readOnlyFields,
				label: { type: "string" },
				file: { type: "string", format: "binary" },
				attachment: { type: "string", format: "binary" },
			},
			["id", "snapshot", "archives", "file"]
		);
		const code = files.get("things/update.ts") ?? "";
		for (const field of Object.keys(readOnlyFields)) {
			expect(code).not.toContain(`.option('${field}',`);
			expect(code).not.toContain(`formData.append('${field}',`);
		}
		await seed({
			"payload.txt": "writable content",
			"attachment.txt": "extra content",
		});
		const { run, requestApi } = setup(files);
		await run([
			"--file",
			"payload.txt",
			"--label",
			"preview",
			"--attachment",
			"attachment.txt",
		]);
		const form = requestApi.mock.calls[0]?.[3].body as FormData;
		expect([...form.keys()]).toEqual(["file", "label", "attachment"]);
		expect(await (form.get("file") as Blob).text()).toBe("writable content");
		expect(form.get("label")).toBe("preview");
		expect(await (form.get("attachment") as Blob).text()).toBe("extra content");
	});

	it("allows omission when only read-only form fields are required", async () => {
		const { run, send, requestApi } = setup(
			multipartFiles(readOnlyFields, Object.keys(readOnlyFields))
		);
		await run();
		expect(send).toHaveBeenCalledExactlyOnceWith({}, {});
		expect(requestApi).not.toHaveBeenCalled();
	});

	it("still requires input when a writable form field is required", async () => {
		const { run, createCommandClient, requestApi, send } = setup(
			multipartFiles(
				{ ...readOnlyFields, file: { type: "string", format: "binary" } },
				["id", "file"]
			)
		);
		await expect(run()).rejects.toThrow("--body or --file is required");
		expect(createCommandClient).not.toHaveBeenCalled();
		expect(requestApi).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
	});

	it("rejects an empty file path before making a request", async () => {
		const files = generateFiles({
			openapi: "3.0.3",
			info: { title: "Multipart bodies", version: "1" },
			paths: {
				"/things": {
					put: {
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": "update",
						summary: "Update a thing",
						requestBody: {
							required: true,
							content: {
								"multipart/form-data": {
									schema: {
										type: "object",
										properties: { file: { type: "string", format: "binary" } },
										required: ["file"],
									},
								},
							},
						},
						responses: { "200": { description: "OK" } },
					},
				},
			},
		});
		const { run, requestApi, send, formatOutput } = setup(files);
		await expect(run(["--file", ""])).rejects.toThrow(
			"Cannot read invalid or empty file:"
		);
		expect(requestApi).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
		expect(formatOutput).not.toHaveBeenCalled();
	});
});
