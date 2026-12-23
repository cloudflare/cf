import { readFileSync } from "node:fs";
import { basename, resolve as resolvePath } from "node:path";

// The paths request bodies and form files were read from, so a dry run can
// show the path rather than the bytes.
const fileSources = new WeakMap<object, string>();

/** The path a request body or form file was read from, as the user gave it. */
export function fileSource(value: object): string | undefined {
	return fileSources.get(value);
}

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
	fileSources.set(bytes, filePath);
	return bytes;
}

/** A `--file` upload as a form file, named like the file it was read from. */
export function formFile(bytes: Buffer<ArrayBuffer>, filePath: string): File {
	const file = new File(
		[bytes],
		filePath.split(/[\\/]/).filter(Boolean).pop() ?? "blob"
	);
	fileSources.set(file, filePath);
	return file;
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

/** Read a multipart field's file, preserving its name and accepting empty files. */
export function readMultipartFile(filePath: string, flagName: string): File {
	try {
		const file = new File([readFileSync(filePath)], basename(filePath));
		fileSources.set(file, filePath);
		return file;
	} catch (err) {
		const reason = err instanceof Error ? err.message : "unknown read error";
		throw new Error(
			`--${flagName}: cannot read file at '${filePath}': ${reason}`,
			{ cause: err }
		);
	}
}
