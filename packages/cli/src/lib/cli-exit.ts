/**
 * Thrown in place of `process.exit()` so callers and tests can inspect the
 * requested exit code. The binary entry point maps it back to `process.exit()`.
 */
export class CliExit extends Error {
	public readonly signal?: NodeJS.Signals;
	public readonly cancelled: boolean;
	public readonly diagnostic?: string;
	public readonly formatDiagnostic?: () => string;

	constructor(
		public readonly code: number,
		options: {
			signal?: NodeJS.Signals;
			cancelled?: boolean;
			diagnostic?: string;
			formatDiagnostic?: () => string;
		} = {}
	) {
		super(`CliExit(${code})`);
		this.name = "CliExit";
		this.signal = options.signal;
		this.cancelled = options.cancelled ?? false;
		this.diagnostic = options.diagnostic;
		this.formatDiagnostic = options.formatDiagnostic;
	}
}
