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
import { buildCli } from "../index.js";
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
		expect(JSON.parse(output.stdout()).body).toEqual({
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

	it.each([
		["binary upload", ["ai", "to-markdown", "--files:file"]],
		["hand-written input", ["migrate", "--wrangler-config:file"]],
		["startup flag", [...zoneCreate, "--quiet:file"]],
	])("does not dereference a %s option", async (_description, args) => {
		captureOutput();
		await expect(
			runCf([...args, join(directory, "missing.txt")])
		).rejects.toThrow("is not supported");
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
