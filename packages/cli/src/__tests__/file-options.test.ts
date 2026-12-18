import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import yargs from "yargs";
import { buildCli } from "../index.js";
import { configureFileOptions, commandOptions } from "../lib/file-options.js";
import {
	assembleBody,
	loadSchemaFlagFiles,
	schemaToFlags,
} from "../lib/schema-flags.js";
import { captureOutput } from "./helpers/capture-output.js";
import { runCf } from "./helpers/run-cf.js";
import type { TelemetryDispatcher } from "../lib/telemetry/dispatcher.js";

const sendCommandEvent = vi.hoisted(() =>
	vi.fn<TelemetryDispatcher["sendCommandEvent"]>()
);

vi.mock("../lib/telemetry/dispatcher.js", () => ({
	getTelemetryDispatcher: () => ({
		enabled: true,
		sendCommandEvent,
		sendAdhocEvent: () => {},
	}),
}));

describe(":file options", () => {
	let directory: string;
	const zoneCreate = ["zones", "create", "--dry-run"];

	beforeEach(() => {
		directory = mkdtempSync(join(tmpdir(), "cf-file-options-"));
		sendCommandEvent.mockClear();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		rmSync(directory, { recursive: true, force: true });
	});

	function file(contents: string, name = "input.txt"): string {
		const path = join(directory, name);
		writeFileSync(path, contents);
		return path;
	}

	it("feeds UTF-8 text and enum defaults through the normal flags", async () => {
		const output = captureOutput();
		await runCf([
			...zoneCreate,
			"--name:file",
			file("@café.example\n"),
			`--type:file=${file("partial", "type.txt")}`,
		]);
		expect(JSON.parse(output.stdout()).body).toMatchObject({
			name: "@café.example\n",
			type: "partial",
		});
	});

	it("uses the command's normal JSON body parser", async () => {
		const output = captureOutput();
		await runCf([
			...zoneCreate,
			"--body:file",
			file('{"name":"example.com"}\n'),
		]);
		expect(output.stdout()).toMatch(/"body": \{\s*"name": "example\.com"\s*\}/);
	});

	it("loads newline-terminated null for a null-only runtime field", async () => {
		const descriptors = schemaToFlags(
			{ type: "object", properties: { unset: { type: "null" } } },
			{ commandFlags: [] }
		);
		const argv = { "unset:file": [file("null\n")] };
		await loadSchemaFlagFiles(descriptors, argv);
		expect(assembleBody(descriptors, argv)).toEqual({
			body: { unset: null },
			errors: [],
		});
	});

	it.each(["", " \t\n"])(
		"rejects blank file contents (%j) for a numeric runtime field",
		async (contents) => {
			const descriptors = schemaToFlags(
				{ type: "object", properties: { count: { type: "integer" } } },
				{ commandFlags: [] }
			);
			const argv = { "count:file": [file(contents)] };
			await expect(loadSchemaFlagFiles(descriptors, argv)).rejects.toThrow(
				"--count:file expects a finite number."
			);
		}
	);

	it("loads a boolean global flag and a numeric query option", async () => {
		const output = captureOutput();
		await runCf([
			"dns",
			"records",
			"list",
			"--zone",
			"test-zone",
			"--dry-run:file",
			file("true\n"),
			"--per-page:file",
			file("54\n", "number.txt"),
		]);
		expect(JSON.parse(output.stdout())).toMatchObject({
			query: { per_page: 54 },
		});
	});

	it("loads a generated option with a colon in its name", async () => {
		const output = captureOutput();
		await runCf([
			"magic-transit",
			"bgp-settings",
			"update",
			"--dry-run",
			`--redistribute-static:wan:file=${file("false\n")}`,
		]);
		expect(JSON.parse(output.stdout()).body).toEqual({
			redistribute: { "static:wan": false },
		});
	});

	it("reports file option usage without logging file paths or values", async () => {
		captureOutput();
		const path = file("private-file-contents");
		await runCf([
			...zoneCreate,
			`--name:file=${path}`,
			"--type:file",
			file("partial", "type.txt"),
		]);
		await runCf([...zoneCreate, "--name", "example.com", "--type", "partial"]);
		const events = sendCommandEvent.mock.calls;
		const finished = events
			.filter(([name]) => name === "cf command finished")
			.map(([, properties]) => properties);
		expect(finished).toMatchObject([
			{
				fileBackedArgs: ["name", "type"],
				argsUsed: ["dry-run", "name", "type"],
				argsCombination: "dry-run, name, type",
				sanitizedArgs: {
					"dry-run": true,
					name: "<REDACTED>",
					type: "<REDACTED>",
				},
			},
			{
				argsUsed: ["dry-run", "name", "type"],
				argsCombination: "dry-run, name, type",
				sanitizedArgs: { "dry-run": true, name: "<REDACTED>", type: "partial" },
			},
		]);
		expect(finished[1]).not.toHaveProperty("fileBackedArgs");
		const serialized = JSON.stringify(events);
		expect(serialized).not.toContain(":file");
		expect(serialized).not.toContain("input.txt");
		expect(serialized).not.toContain("type.txt");
		expect(serialized).not.toContain("private-file-contents");
	});

	it("runs array coercion on values from repeated file options", async () => {
		const output = captureOutput();
		await runCf([
			"zones",
			"list",
			"--dry-run",
			"--type:file",
			file("full,partial"),
			"--type:file",
			file("secondary", "secondary.txt"),
		]);
		expect(JSON.parse(output.stdout())).toMatchObject({
			query: { type: ["full", "partial", "secondary"] },
		});
	});

	it("rejects unreadable paths and directories", async () => {
		captureOutput();
		await expect(
			runCf([...zoneCreate, "--name:file", join(directory, "missing")])
		).rejects.toThrow(/cannot read file .*\(ENOENT\)/);
		await expect(
			runCf([...zoneCreate, "--name:file", directory])
		).rejects.toThrow("not a regular file");
		expect(sendCommandEvent).toHaveBeenLastCalledWith(
			"cf command finished",
			expect.objectContaining({ outcome: "error" })
		);
		expect(sendCommandEvent.mock.lastCall?.[1]).not.toHaveProperty(
			"fileBackedArgs"
		);
	});

	it("loads a global alias and retains its validation", async () => {
		captureOutput();
		await expect(runCf(["--z:file", file(""), ...zoneCreate])).rejects.toThrow(
			"--zone requires a non-empty value"
		);
	});

	it.each([
		["--name:file", "expects"],
		["--bogus:file", "Unknown argument: bogus:file"],
	])(
		"rejects bad input to %s without running the command",
		async (flag, message) => {
			captureOutput();
			const args =
				flag === "--name:file"
					? [flag, file(""), flag, file("")]
					: [flag, join(directory, "missing.txt")];
			await expect(runCf([...zoneCreate, ...args])).rejects.toThrow(message);
		}
	);

	it("rejects mixing inline and file forms", async () => {
		captureOutput();
		await expect(
			runCf([...zoneCreate, "--name", "inline", "--name:file", file("on disk")])
		).rejects.toThrow("Use either --name or --name:file");
	});

	it.each(["--dry-run=false", "--no-dry-run", "--dryRun=false"])(
		"distinguishes explicit %s from the default",
		async (inline) => {
			captureOutput();
			await expect(
				runCf(["zones", "create", inline, "--dry-run:file", file("true")])
			).rejects.toThrow("Use either --dry-run or --dry-run:file");
		}
	);

	it("rejects a short inline alias mixed with a file option", async () => {
		captureOutput();
		await expect(
			runCf(["-z=inline", "--zone:file", file("on disk"), ...zoneCreate])
		).rejects.toThrow("Use either --zone or --zone:file");
	});

	it("honors a multi-character short alias when short option groups are disabled", async () => {
		captureOutput();
		await expect(
			runCf([
				"access",
				"curl",
				"https://example.com",
				"-ar",
				"--allow-request:file",
				file("false"),
			])
		).rejects.toThrow("Use either --allow-request or --allow-request:file");
	});

	it.each(["--test-value:file", "--testValue:file"])(
		"loads %s without treating tokens after -- as options",
		async (flag) => {
			const args = ["example", flag, file("loaded"), "--", "--testValue"];
			const parser = yargs(args).exitProcess(false).strict();
			configureFileOptions(parser, args);
			parser.command(
				"example",
				"",
				(builder) =>
					commandOptions(builder, { "test-value": { type: "string" } }),
				() => {}
			);
			const argv = await parser.parseAsync();
			expect(argv).toMatchObject({
				"test-value": "loaded",
				testValue: "loaded",
			});
			expect(argv).not.toHaveProperty("test-value:file");
			expect(argv).not.toHaveProperty("testValue:file");
		}
	);

	it.each([
		["binary upload", ["ai", "to-markdown", "--files:file"]],
		["hand-written input", ["migrate", "--wrangler-config:file"]],
		["startup flag", [...zoneCreate, "--quiet:file"]],
	])("does not dereference a %s option", async (_description, args) => {
		captureOutput();
		await expect(
			runCf([...args, join(directory, "missing.txt")])
		).rejects.toThrow(/Unknown arguments?: \S+:file/);
	});

	it("loads hand-written options and aliases before validation", async () => {
		const output = captureOutput();
		await runCf([
			"containers",
			"images",
			"delete",
			"example/image:tag",
			"--f:file",
			file("true"),
			"--dry-run:file",
			file("true", "dry-run.txt"),
		]);
		expect(JSON.parse(output.stdout())).toMatchObject({
			dryRun: true,
			executed: false,
		});
	});

	it("rejects specifying both spellings of a scalar file option", async () => {
		captureOutput();
		await expect(
			runCf([
				"dns",
				"records",
				"list",
				"--dry-run",
				"--zone",
				"test-zone",
				"--per-page:file",
				file("10"),
				"--perPage:file",
				file("20", "other.txt"),
			])
		).rejects.toThrow("expects one file path");
	});

	it("registers companions again when yargs rebuilds the same command", async () => {
		const args = ["example", "--name:file", file("loaded")];
		const parser = yargs(args).exitProcess(false).strict();
		configureFileOptions(parser, args);
		parser.command(
			"example",
			"",
			(builder) => commandOptions(builder, { name: { type: "string" } }),
			() => {}
		);
		await expect(parser.parseAsync()).resolves.toMatchObject({
			name: "loaded",
		});
		await expect(parser.parseAsync()).resolves.toMatchObject({
			name: "loaded",
		});
	});

	it("explains the suffix in root help only and never reads paths for help", async () => {
		expect(await buildCli(["--help"]).cli.getHelp()).toContain("Append :file");
		const output = captureOutput();
		await runCf([
			...zoneCreate,
			"--name:file",
			join(directory, "missing.txt"),
			"--help",
		]);
		expect(output.stdout()).toContain("--name");
		expect(output.stdout()).not.toContain(":file");
	});
});
