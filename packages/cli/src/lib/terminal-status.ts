/**
 * Terminal status reporting outside the main terminal buffer.
 *
 * Two protocols are written to stderr, so JSON stdout stays machine-readable:
 *
 * - OSC 7501 (Program Status Protocol) reports whether cf is working, blocked
 *   on the user, done, or failed. Terminals must ignore OSC sequences they do
 *   not understand, so it is written to any interactive stderr terminal.
 *   https://www.superlogical.com/rex/docs/build/program-status
 * - OSC 9;4 shows indeterminate progress while cf is working. Some terminals
 *   misread it as an OSC 9 notification, so it is limited to terminals known
 *   to support it.
 */
import { Buffer } from "node:buffer";
import { stripVTControlCharacters } from "node:util";
import ci from "ci-info";
import { hasQuietFlag } from "./args.js";
import { CliExit } from "./cli-exit.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";

export const OscProgressState = {
	Hidden: 0,
	Normal: 1,
	Error: 2,
	Indeterminate: 3,
	Warning: 4,
} as const;

export type OscProgressState =
	(typeof OscProgressState)[keyof typeof OscProgressState];

export type TerminalStatus =
	| { state: "idle" | "working" | "done" | "error"; message?: string }
	| {
			state: "blocked";
			kind: "permission" | "question" | "auth";
			message?: string;
	  };

const APP = "cf";
// The protocol drops a whole report when decoded `msg` exceeds 2048 bytes.
const MAX_MESSAGE_BYTES = 2048;

function truncateUtf8(text: string, maxBytes: number): string {
	if (Buffer.byteLength(text) <= maxBytes) {
		return text;
	}
	let bytes = 0;
	let end = 0;
	for (const char of text) {
		bytes += Buffer.byteLength(char);
		if (bytes > maxBytes) {
			break;
		}
		end += char.length;
	}
	return text.slice(0, end);
}

/**
 * Encode an OSC 7501 report for the root record, which the protocol reserves
 * for a program reporting only its own state. Every report names cf, since
 * each one replaces the last.
 */
export function formatProgramStatus(status: TerminalStatus): string {
	const pairs = [`state=${status.state}`, `app=${APP}`];
	if (status.state === "blocked") {
		pairs.push(`kind=${status.kind}`);
	}
	// Decoded text must be a single line without control or bidi characters.
	const message = truncateUtf8(
		sanitizeTerminalText(stripVTControlCharacters(status.message ?? ""))
			.replace(/\s+/g, " ")
			.trim(),
		MAX_MESSAGE_BYTES
	);
	if (message) {
		pairs.push(`msg=${Buffer.from(message).toString("base64")}`);
	}
	return `\u001b]7501;${pairs.join(":")}\u0007`;
}

function firstLine(error: unknown): string | undefined {
	if (!(error instanceof Error) || error instanceof CliExit) {
		return undefined;
	}
	return stripVTControlCharacters(error.message).split(/\r?\n/, 1)[0];
}

class TerminalStatusController {
	private current: TerminalStatus | undefined;
	private cleanupRegistered = false;

	get isDisabled(): boolean {
		return (
			process.env.CF_NO_OSC_PROGRESS === "1" ||
			process.env.CF_QUIET === "1" ||
			hasQuietFlag()
		);
	}

	/** Whether OSC 7501 reports may be written. */
	get isSupported(): boolean {
		return (
			!this.isDisabled &&
			process.stderr.isTTY === true &&
			!ci.isCI &&
			process.env.TERM !== "dumb"
		);
	}

	/** Whether OSC 9;4 progress may be written. */
	get isProgressSupported(): boolean {
		if (!this.isSupported) {
			return false;
		}

		if (process.env.CF_FORCE_OSC_PROGRESS === "1") {
			return true;
		}

		const termProgram = process.env.TERM_PROGRAM?.toLowerCase() ?? "";
		if (
			termProgram.includes("ghostty") ||
			termProgram.includes("iterm") ||
			termProgram.includes("wezterm")
		) {
			return true;
		}

		if (process.env.WT_SESSION) {
			return true;
		}

		if (process.env.ConEmuANSI === "ON") {
			return true;
		}

		return false;
	}

	report(status: TerminalStatus): void {
		if (!this.isSupported) {
			return;
		}

		this.current = status;
		process.stderr.write(formatProgramStatus(status));
		if (status.state === "working") {
			this.ensureCleanup();
			this.writeProgress(OscProgressState.Indeterminate);
		} else {
			this.writeProgress(OscProgressState.Hidden);
		}
	}

	/**
	 * Report `status` while `task` runs, then restore the previous status. With
	 * none, cf is still running. A bare OSC 7501 clear would also remove records
	 * other programs keep on this terminal, so cf never sends one.
	 */
	async during<T>(status: TerminalStatus, task: () => Promise<T>): Promise<T> {
		const previous = this.current;
		this.report(status);
		try {
			return await task();
		} finally {
			this.report(previous ?? { state: "working" });
		}
	}

	/**
	 * Report a workflow as working, then leave a done or error record behind
	 * once it ends. A cancelled workflow reports idle, as the protocol asks.
	 */
	async track<T>(
		messages: { working: string; done: string; failed: string },
		task: () => Promise<T>
	): Promise<T> {
		this.report({ state: "working", message: messages.working });
		try {
			const result = await task();
			this.report({ state: "done", message: messages.done });
			return result;
		} catch (error) {
			// A delegate killed by any other signal, such as SIGKILL, failed.
			if (
				error instanceof CliExit &&
				(error.cancelled ||
					error.signal === "SIGINT" ||
					error.signal === "SIGTERM")
			) {
				this.report({ state: "idle" });
			} else {
				this.report({
					state: "error",
					message: firstLine(error) || messages.failed,
				});
			}
			throw error;
		}
	}

	private ensureCleanup(): void {
		if (this.cleanupRegistered) {
			return;
		}

		this.cleanupRegistered = true;
		// Terminals drop OSC 7501 working and blocked records themselves when
		// cf exits, and keep done and error records for the user to find.
		process.on("exit", () => {
			this.writeProgress(OscProgressState.Hidden);
		});
	}

	private writeProgress(state: OscProgressState): void {
		if (!this.isProgressSupported) {
			return;
		}

		process.stderr.write(`\u001b]9;4;${state};0\u0007`);
	}
}

export const terminalStatus = new TerminalStatusController();
