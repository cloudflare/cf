import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { captureOutput } from "./helpers/capture-output.js";
import { runCf } from "./helpers/run-cf.js";

describe("command recommendations", () => {
	let output: ReturnType<typeof captureOutput>;
	let consoleError: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		output = captureOutput();
		consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	function stderr(): string {
		const consoleErrorOutput = consoleError.mock.calls
			.map((call: unknown[]) => String(call[0]))
			.join("\n");
		return `${output.stderr()}${consoleErrorOutput}`;
	}

	it.each([
		["acount", "cf accounts"],
		["acces", "cf access"],
	])("suggests close top-level command %s once", async (typo, command) => {
		await expect(runCf([typo])).rejects.toThrow(`Unknown command: ${typo}`);

		expect(
			stderr().match(new RegExp(`Did you mean\\?\\n  ${command}\\n`, "g"))
		).toHaveLength(1);
		expect(stderr()).toContain(`Not it? Run cf cli search ${typo}`);
		expect(stderr()).not.toContain("For more information");
	});

	it("corrects a word at a nested level, including swapped letters", async () => {
		await expect(runCf(["r2", "buckets", "lsit"])).rejects.toThrow(
			"Unknown command: lsit"
		);

		expect(stderr()).toContain("Did you mean?\n  cf r2 buckets list\n");
	});

	it("suggests the full command with the arguments and flags typed", async () => {
		await expect(
			runCf(["zone", "list", "--name", "example.com"])
		).rejects.toThrow("Unknown commands: zone, list");

		expect(stderr()).toContain(
			"Did you mean?\n  cf zones list --name example.com\n"
		);
		expect(stderr()).toContain('Not it? Run cf cli search "zone list"');
	});

	it("keeps positional arguments after the corrected command", async () => {
		await expect(runCf(["kv", "namespace", "get", "abc123"])).rejects.toThrow(
			"Unknown commands: namespace, get, abc123"
		);

		expect(stderr()).toContain("  cf kv namespaces get abc123\n");
		expect(stderr()).toContain('cf cli search "kv namespace get"');
	});

	it("adds a group left out in front, among commands accepting the flags", async () => {
		await expect(runCf(["tail", "--worker", "example"])).rejects.toThrow(
			"Unknown command: tail"
		);

		expect(stderr()).toContain(
			"Did you mean?\n  cf observability tail --worker example\n"
		);
		expect(stderr()).not.toContain("cf tunnels tail");
	});

	it("lists two equally close commands", async () => {
		await expect(runCf(["secret"])).rejects.toThrow("Unknown command: secret");

		expect(stderr()).toContain(
			"Did you mean one of these?\n  cf secrets-store secrets\n  cf workers secrets\n"
		);
	});

	it("points to search when no command is close", async () => {
		await expect(
			runCf(["d1", "execute", "example", "--sql", "SELECT 1"])
		).rejects.toThrow("Unknown commands: execute, example");

		expect(stderr()).not.toContain("Did you mean");
		expect(stderr()).toContain(
			'Find the right command with cf cli search "d1 execute example"'
		);
	});

	it("does not suggest a distant command", async () => {
		await expect(runCf(["unrecognizable"])).rejects.toThrow(
			"Unknown command: unrecognizable"
		);

		expect(stderr()).not.toContain("Did you mean");
		expect(stderr()).not.toContain("cf <command> [options]");
		expect(stderr()).toMatch(
			/Unknown command: unrecognizable[\s\S]*Find the right command with cf cli search unrecognizable/
		);
	});

	it.each(["--help", "-h"])(
		"rejects an unknown top-level command with %s",
		async (help) => {
			await expect(runCf(["malformed", help])).rejects.toThrow(
				"Unknown command: malformed"
			);

			expect(output.stdout()).toBe("");
			expect(stderr()).toContain("Unknown command: malformed");
			expect(stderr()).toContain(
				"Find the right command with cf cli search malformed"
			);
		}
	);

	it("lists global flags when several unknown root flags are supplied", async () => {
		await expect(
			runCf(["--unknown-first", "--unknown-second"])
		).rejects.toThrow("Unknown arguments:");
		expect(stderr()).toContain("Global flags:");
		expect(stderr()).toContain("--profile");
		expect(stderr()).toContain("For more information, run cf --help");
	});

	it("rejects an unknown command after a global option value", async () => {
		await expect(
			runCf(["--profile", "example", "unrecognizable", "--help"])
		).rejects.toThrow("Unknown command: unrecognizable");
	});

	it.each([
		["workers", "malformed"],
		["r2", "buckets", "unrecognizable"],
	])("rejects an unknown nested command in %j with --help", async (...path) => {
		const unknown = path.at(-1);
		await expect(runCf([...path, "--help"])).rejects.toThrow(
			`Unknown command: ${unknown}`
		);

		expect(output.stdout()).toBe("");
		expect(stderr()).toContain(`cf cli search "${path.join(" ")}"`);
	});

	it.each(["--help", "-h"])(
		"rejects surplus positional arguments with %s",
		async (help) => {
			for (const path of [
				["workers", "list"],
				["r2", "buckets", "get", "example"],
				["init", "./example"],
			]) {
				await expect(runCf([...path, "malformed", help])).rejects.toThrow(
					"Unknown command: malformed"
				);
			}
			expect(output.stdout()).toBe("");
			expect(stderr()).toContain(
				"For more information, run cf workers list --help"
			);
			expect(stderr()).toContain(
				"For more information, run cf r2 buckets get --help"
			);
			expect(stderr()).toContain("For more information, run cf init --help");
		}
	);

	it("points to search for an unknown nested command", async () => {
		await expect(runCf(["workers", "malformed"])).rejects.toThrow(
			"Unknown command: malformed"
		);

		expect(stderr()).not.toContain("cf workers\n");
		expect(stderr()).toMatch(
			/Unknown command: malformed[\s\S]*cf cli search "workers malformed"/
		);
	});

	it("shows the leaf help hint after an invalid flag", async () => {
		await expect(runCf(["workers", "list", "--malformed"])).rejects.toThrow(
			"Unknown argument: malformed"
		);

		expect(stderr()).not.toContain("List all Workers for an account.");
		expect(stderr()).toMatch(
			/Unknown argument: malformed[\s\S]*For more information, run cf workers list --help/
		);
	});

	it("shows the root help hint for an invalid global flag", async () => {
		await expect(runCf(["--malformed"])).rejects.toThrow(
			"Unknown argument: malformed"
		);

		expect(stderr()).toContain("For more information, run cf --help");
		expect(stderr()).toContain("Global flags:");
		expect(stderr()).toContain("-q, --quiet");
		expect(stderr()).toContain("--persist-to");
		expect(stderr()).toContain("-h, --help");
		expect(stderr()).not.toContain("--temporary-account");
		expect(stderr()).not.toContain("--event-code");
	});

	it("does not suggest hidden commands", async () => {
		await expect(runCf(["toolz"])).rejects.toThrow("Unknown command: toolz");

		expect(stderr()).not.toContain("cf tools");
	});

	it("keeps top-level help successful", async () => {
		await expect(runCf(["--help"])).resolves.toEqual({ exitCode: 0 });

		expect(output.stdout()).toContain("cf <command> [options]");
		expect(stderr()).not.toContain("Did you mean");
	});

	it.each([
		[["r2", "buckets"], "cf r2 buckets"],
		[["r2", "buckets", "get", "example"], "cf r2 buckets get"],
		[["init", "./example"], "cf init"],
		[["dev", "one", "two"], "cf dev"],
		[["ai", "run"], "cf ai run"],
		[
			["registrar", "registrations", "create"],
			"cf registrar registrations create",
		],
	])("keeps valid help successful for %j", async (path, heading) => {
		await expect(runCf([...path, "--help"])).resolves.toEqual({
			exitCode: 0,
		});

		expect(output.stdout()).toContain(heading);
	});

	it("keeps group help behavior when a subcommand is missing", async () => {
		await expect(runCf(["r2", "buckets"])).resolves.toEqual({ exitCode: 0 });

		expect(output.stdout()).toContain("cf r2 buckets");
		expect(stderr()).not.toContain("Did you mean");
	});

	it("keeps the missing positional error for leaf commands", async () => {
		await expect(runCf(["r2", "buckets", "get"])).rejects.toThrow(
			"Not enough non-option arguments: got 0, need at least 1"
		);

		expect(stderr()).not.toContain("Did you mean");
		expect(stderr()).toContain(
			"For more information, run cf r2 buckets get --help"
		);
	});
});
