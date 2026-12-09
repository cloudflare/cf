import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { CliExit } from "../../lib/cli-exit.js";
import {
	formatProgramStatus,
	OscProgressState,
	terminalStatus,
} from "../../lib/terminal-status.js";

const ciInfo = vi.hoisted(() => ({ isCI: false }));
vi.mock("ci-info", () => ({ default: ciInfo }));

const INDETERMINATE = `\u001b]9;4;${OscProgressState.Indeterminate};0\u0007`;
const HIDDEN = `\u001b]9;4;${OscProgressState.Hidden};0\u0007`;
const CLEAR = "\u001b]7501;state=clear\u0007";

function decodeMessage(sequence: string): string | undefined {
	const msg = sequence
		.slice(0, -1)
		.split(":")
		.find((pair) => pair.startsWith("msg="))
		?.slice("msg=".length);
	return msg === undefined
		? undefined
		: Buffer.from(msg, "base64").toString("utf8");
}

describe("terminal-status", () => {
	let originalStderrIsTTY: boolean | undefined;
	let originalArgv: string[];
	let stderrWrite: string[];
	let stdoutWrite: string[];

	beforeEach(() => {
		originalArgv = process.argv;
		originalStderrIsTTY = process.stderr.isTTY;

		stderrWrite = [];
		stdoutWrite = [];

		vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
			stderrWrite.push(String(chunk));
			return true;
		});
		vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
			stdoutWrite.push(String(chunk));
			return true;
		});

		Object.defineProperty(process.stderr, "isTTY", {
			configurable: true,
			value: true,
		});
		vi.stubEnv("TERM_PROGRAM", "unknown");
		vi.stubEnv("TERM", "xterm-256color");
		vi.stubEnv("CF_NO_OSC_PROGRESS", undefined);
		vi.stubEnv("CF_FORCE_OSC_PROGRESS", undefined);
		vi.stubEnv("CF_QUIET", undefined);
		vi.stubEnv("WT_SESSION", undefined);
		vi.stubEnv("ConEmuANSI", undefined);
		// The controller is a singleton, so forget any status an earlier test left.
		terminalStatus.clear();
		stderrWrite.length = 0;
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
		ciInfo.isCI = false;
		process.argv = originalArgv;

		Object.defineProperty(process.stderr, "isTTY", {
			configurable: true,
			value: originalStderrIsTTY,
		});
	});

	describe("formatProgramStatus", () => {
		it("encodes state, app, kind, and a base64 message", () => {
			expect(
				formatProgramStatus({
					state: "blocked",
					kind: "permission",
					message: "Continue?",
				})
			).toBe(
				`\u001b]7501;state=blocked:app=cf:kind=permission:msg=${Buffer.from("Continue?").toString("base64")}\u0007`
			);
		});

		it("omits an empty message", () => {
			expect(formatProgramStatus({ state: "done", message: "  " })).toBe(
				"\u001b]7501;state=done:app=cf\u0007"
			);
		});

		it("encodes clear without app", () => {
			expect(formatProgramStatus("clear")).toBe(CLEAR);
		});

		it("flattens styled, multi-line, and bidi text to one plain line", () => {
			const sequence = formatProgramStatus({
				state: "working",
				message: "\u001b[1mDeploy\u001b[22m\n\tmy\u202eworker  ",
			});

			expect(decodeMessage(sequence)).toBe("Deploy my worker");
		});

		it("truncates long messages on a UTF-8 character boundary", () => {
			const sequence = formatProgramStatus({
				state: "working",
				message: "é".repeat(1500),
			});
			const message = decodeMessage(sequence) ?? "";

			expect(Buffer.byteLength(message)).toBe(2048);
			expect(message).toBe("é".repeat(1024));
		});
	});

	describe("support", () => {
		it("writes OSC 7501 to an unrecognised terminal without OSC 9;4", () => {
			terminalStatus.report({ state: "working", message: "Loading" });

			expect(stderrWrite).toEqual([
				formatProgramStatus({ state: "working", message: "Loading" }),
			]);
			expect(stdoutWrite).toEqual([]);
		});

		it("also writes OSC 9;4 to a recognised terminal", () => {
			vi.stubEnv("TERM_PROGRAM", "WezTerm");

			terminalStatus.report({ state: "working" });

			expect(stderrWrite).toEqual([
				formatProgramStatus({ state: "working" }),
				INDETERMINATE,
			]);
		});

		it("supports an explicit OSC 9;4 opt-in", () => {
			vi.stubEnv("CF_FORCE_OSC_PROGRESS", "1");

			terminalStatus.report({ state: "working" });

			expect(stderrWrite).toContain(INDETERMINATE);
		});

		it("hides OSC 9;4 progress when no longer working", () => {
			vi.stubEnv("TERM_PROGRAM", "ghostty");

			terminalStatus.report({ state: "done" });

			expect(stderrWrite).toEqual([
				formatProgramStatus({ state: "done" }),
				HIDDEN,
			]);
		});

		it.each([
			["stderr is not a terminal", () => setStderrTTY(false)],
			["running in CI", () => (ciInfo.isCI = true)],
			["TERM is dumb", () => vi.stubEnv("TERM", "dumb")],
			[
				"CF_NO_OSC_PROGRESS is set",
				() => vi.stubEnv("CF_NO_OSC_PROGRESS", "1"),
			],
			["CF_QUIET is set", () => vi.stubEnv("CF_QUIET", "1")],
			[
				"--quiet is passed",
				() => (process.argv = ["node", "cf", "kv", "list", "--quiet"]),
			],
		])("writes nothing when %s", (_name, setup) => {
			vi.stubEnv("TERM_PROGRAM", "ghostty");
			setup();

			terminalStatus.report({ state: "working" });
			terminalStatus.clear();

			expect(stderrWrite).toEqual([]);
			expect(stdoutWrite).toEqual([]);
		});

		it("does not register exit cleanup when unsupported", async () => {
			vi.resetModules();
			setStderrTTY(false);
			const processOn = vi.spyOn(process, "on");
			const { terminalStatus: freshTerminalStatus } =
				await import("../../lib/terminal-status.js");

			freshTerminalStatus.report({ state: "working" });

			expect(processOn).not.toHaveBeenCalledWith("exit", expect.any(Function));
		});
	});

	describe("during", () => {
		it("clears after the task when nothing was reported before", async () => {
			await expect(
				terminalStatus.during(
					{ state: "blocked", kind: "question", message: "Name?" },
					async () => "answer"
				)
			).resolves.toBe("answer");

			expect(stderrWrite).toEqual([
				formatProgramStatus({
					state: "blocked",
					kind: "question",
					message: "Name?",
				}),
				CLEAR,
			]);
		});

		it("restores the previous status, even when the task fails", async () => {
			terminalStatus.report({ state: "working", message: "Deploying" });
			stderrWrite.length = 0;

			await expect(
				terminalStatus.during(
					{ state: "blocked", kind: "permission", message: "Continue?" },
					async () => {
						throw new Error("boom");
					}
				)
			).rejects.toThrow("boom");

			expect(stderrWrite.at(-1)).toBe(
				formatProgramStatus({ state: "working", message: "Deploying" })
			);
		});
	});

	describe("track", () => {
		const messages = {
			working: "Deploying",
			done: "Deploy complete",
			failed: "Deploy failed",
		};

		it("reports working, then done", async () => {
			await expect(terminalStatus.track(messages, async () => 1)).resolves.toBe(
				1
			);

			expect(stderrWrite).toEqual([
				formatProgramStatus({ state: "working", message: "Deploying" }),
				formatProgramStatus({ state: "done", message: "Deploy complete" }),
			]);
		});

		it("reports the first line of an error", async () => {
			await expect(
				terminalStatus.track(messages, async () => {
					throw new Error("\u001b[31mNo Worker found\u001b[39m\nRun cf init");
				})
			).rejects.toThrow("No Worker found");

			expect(stderrWrite.at(-1)).toBe(
				formatProgramStatus({ state: "error", message: "No Worker found" })
			);
		});

		it("reports the failed message for a non-zero exit", async () => {
			await expect(
				terminalStatus.track(messages, async () => {
					throw new CliExit(1);
				})
			).rejects.toBeInstanceOf(CliExit);

			expect(stderrWrite.at(-1)).toBe(
				formatProgramStatus({ state: "error", message: "Deploy failed" })
			);
		});

		it.each([
			["cancelled", new CliExit(130, { cancelled: true })],
			["interrupted", new CliExit(130, { signal: "SIGINT" })],
		])("clears when %s", async (_name, exit) => {
			await expect(
				terminalStatus.track(messages, async () => {
					throw exit;
				})
			).rejects.toBe(exit);

			expect(stderrWrite.at(-1)).toBe(CLEAR);
		});
	});
});

function setStderrTTY(value: boolean): void {
	Object.defineProperty(process.stderr, "isTTY", {
		configurable: true,
		value,
	});
}
