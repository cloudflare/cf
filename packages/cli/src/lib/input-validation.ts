import { readFileSync } from "node:fs";
import { basename, resolve as resolvePath } from "node:path";

/**
 * Read a `--file <path>` flag value into a Buffer, with friendly errors.
 *
 * Used by generated handlers for non-JSON `--file` uploads (raw
 * octet-stream bodies and multipart payload fields). Unlike a bare
 * `readFileSync`, this:
 *   - wraps read failures (ENOENT, EACCES, …) so the user sees
 *     `Cannot read invalid or empty file: <path>` instead of a raw
 *     `node:fs` stack trace,
 *   - preserves the user-supplied path in the message rather than the
 *     resolved absolute path (no cwd leak into scripted CI logs),
 *   - rejects empty files up-front instead of sending a zero-byte body
 *     that the API rejects with an opaque 500.
 *
 * The path is resolved relative to `process.cwd()`, matching shell
 * conventions.
 */
export function readFileForFlag(filePath: string): Buffer<ArrayBuffer> {
	let bytes: Buffer<ArrayBuffer>;
	try {
		bytes = readFileSync(resolvePath(filePath));
	} catch {
		throw new Error(`Cannot read invalid or empty file: ${filePath}`);
	}
	if (bytes.byteLength === 0) {
		throw new Error(`Cannot read invalid or empty file: ${filePath}`);
	}
	return bytes;
}

/**
 * The yargs `coerce` of a number positional or flag. yargs reads a
 * non-numeric value as `NaN`, which a JSON body would send as `null`, and
 * keeps every value of a repeated flag.
 */
export function finiteNumber(name: string): (value: unknown) => number {
	return (value) => {
		if (Array.isArray(value)) {
			throw new Error(`${name} must be provided once.`);
		}
		if (typeof value !== "number" || !Number.isFinite(value)) {
			throw new Error(`${name} expects a finite number.`);
		}
		return value;
	};
}

/**
 * The yargs `coerce` of a number array positional or flag. Like
 * {@link finiteNumber}, it rejects values yargs read as `NaN` or
 * `Infinity`, which a JSON body would send as `null`.
 */
export function finiteNumbers(name: string): (value: unknown) => number[] {
	return (value) => {
		const values: unknown[] = Array.isArray(value) ? value : [value];
		if (!values.every((v) => typeof v === "number" && Number.isFinite(v))) {
			throw new Error(`${name} expects finite numbers.`);
		}
		return values as number[];
	};
}

/** Read a multipart field's file, preserving its name and accepting empty files. */
export function readMultipartFile(filePath: string, flagName: string): File {
	try {
		return new File([readFileSync(filePath)], basename(filePath));
	} catch (err) {
		const reason = err instanceof Error ? err.message : "unknown read error";
		throw new Error(
			`--${flagName}: cannot read file at '${filePath}': ${reason}`,
			{ cause: err }
		);
	}
}
