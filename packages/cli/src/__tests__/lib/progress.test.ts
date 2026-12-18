import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
	type MockInstance,
} from "vite-plus/test";
import { afterProgress, withProgress } from "../../lib/progress.js";
import { terminalStatus } from "../../lib/terminal-status.js";

const spinner = vi.hoisted(() =>
	vi.fn(() => ({
		error: vi.fn(),
		start: vi.fn(),
		stop: vi.fn(),
	}))
);
vi.mock("@clack/prompts", () => ({ spinner }));

const ciInfo = vi.hoisted(() => ({ isCI: false }));
vi.mock("ci-info", () => ({ default: ciInfo }));
vi.mock("../../lib/agent-context.js", () => ({
	detectAgentContext: () => ({ isAgentic: false }),
}));

describe("withProgress", () => {
	const originalStdinIsTTY = process.stdin.isTTY;
	const originalStdoutIsTTY = process.stdout.isTTY;
	const originalStderrIsTTY = process.stderr.isTTY;
	const setTTY = (
		stream: NodeJS.ReadStream | NodeJS.WriteStream,
		value: boolean | undefined
	) => Object.defineProperty(stream, "isTTY", { configurable: true, value });

	let during: MockInstance<typeof terminalStatus.during>;
	let report: MockInstance<typeof terminalStatus.report>;

	beforeEach(() => {
		during = vi
			.spyOn(terminalStatus, "during")
			.mockImplementation((_status, task) => task());
		report = vi.spyOn(terminalStatus, "report").mockImplementation(() => {});
		vi.stubEnv("NO_COLOR", undefined);
		vi.stubEnv("FORCE_COLOR", undefined);
		setTTY(process.stdin, true);
		setTTY(process.stderr, true);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
		spinner.mockClear();
		ciInfo.isCI = false;
		setTTY(process.stdin, originalStdinIsTTY);
		setTTY(process.stdout, originalStdoutIsTTY);
		setTTY(process.stderr, originalStderrIsTTY);
	});

	it("flushes queued output after stopping the spinner", async () => {
		const write = vi.fn(() => {
			expect(spinner.mock.results[0]?.value.stop).toHaveBeenCalledOnce();
		});
		await withProgress("Loading", async () => {
			await Promise.resolve();
			afterProgress(write);
			expect(write).not.toHaveBeenCalled();
		});
		expect(write).toHaveBeenCalledOnce();
	});

	it("draws on stderr while stdout is redirected", async () => {
		setTTY(process.stdout, false);

		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(spinner).toHaveBeenCalledWith(
			expect.objectContaining({ output: process.stderr })
		);
	});

	it("does not draw when stderr is not a terminal", async () => {
		setTTY(process.stdout, true);
		setTTY(process.stderr, false);

		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(spinner).not.toHaveBeenCalled();
	});

	it("does not draw when stdin is piped", async () => {
		setTTY(process.stdin, false);

		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(spinner).not.toHaveBeenCalled();
	});

	it("does not draw in CI", async () => {
		ciInfo.isCI = true;

		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(spinner).not.toHaveBeenCalled();
	});

	it("exits as SIGINT and SIGTERM would while drawing", async () => {
		const exit = vi
			.spyOn(process, "exit")
			.mockImplementation(() => undefined as never);
		let finish = () => {};
		const running = withProgress(
			"Loading",
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				})
		);

		process.emit("SIGINT", "SIGINT");
		process.emit("SIGTERM", "SIGTERM");
		finish();
		await running;
		process.emit("SIGINT", "SIGINT");

		expect(exit.mock.calls).toEqual([[130], [143]]);
		expect(report.mock.calls).toEqual([
			[{ state: "idle" }],
			[{ state: "idle" }],
		]);
	});

	it("exits 130 when Ctrl+C or Esc ends the process while drawing", async () => {
		let finish = () => {};
		const running = withProgress(
			"Loading",
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				})
		);

		// clack's spinner exits 0 when it reads Ctrl+C or Esc as a keypress.
		process.emit("exit", 0);
		const exitCode = process.exitCode;
		process.exitCode = undefined;
		finish();
		await running;

		expect(exitCode).toBe(130);
		expect(report).toHaveBeenCalledWith({ state: "idle" });
	});

	it("reports working status when animation is disabled", async () => {
		vi.stubEnv("NO_COLOR", "1");

		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(spinner).not.toHaveBeenCalled();
		expect(during).toHaveBeenCalledWith(
			{ state: "working", message: "Loading" },
			expect.any(Function)
		);
	});

	it("reports working status while drawing", async () => {
		await expect(withProgress("Loading", async () => "ok")).resolves.toBe("ok");

		expect(during).toHaveBeenCalledOnce();
		expect(during).toHaveBeenCalledWith(
			{ state: "working", message: "Loading" },
			expect.any(Function)
		);
	});

	it("rethrows failures after reporting status", async () => {
		await expect(
			withProgress("Loading", async () => {
				throw new Error("boom");
			})
		).rejects.toThrow("boom");

		expect(during).toHaveBeenCalledOnce();
	});
});
