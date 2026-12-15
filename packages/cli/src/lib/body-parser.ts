/**
 * Body Parser
 *
 * Parses raw JSON input from the `--body` CLI flag and reconstructs
 * request bodies from individual CLI flags.
 *
 * No value "hardening" happens here. cf is a client-side CLI driving the
 * user's own credentials — there's no trust boundary — and the client
 * JSON-serialises the body before sending, so any byte (control chars
 * included) is escaped into valid JSON. The API, not cf, is the
 * authority on what a field may contain.
 */

import { isDeepStrictEqual } from "node:util";

/**
 * Set a value at a nested path in an object, creating intermediate objects as needed.
 * Used by generated commands to reconstruct the API request body from flat CLI flags.
 *
 * @example
 * const body = {};
 * setNestedValue(body, ['origin', 'host'], 'db.example.com');
 * // body = { origin: { host: 'db.example.com' } }
 */
export function setNestedValue(
	obj: Record<string, unknown>,
	path: string[],
	value: unknown
): void {
	if (path.length === 0) {
		return;
	}
	let current: Record<string, unknown> = obj;
	for (let i = 0; i < path.length - 1; i++) {
		const key = path[i] ?? "";
		if (!current[key] || typeof current[key] !== "object") {
			current[key] = {};
		}
		current = current[key] as Record<string, unknown>;
	}
	const lastKey = path.at(-1) ?? "";
	current[lastKey] = value;
}

export function compactBody<T>(
	value: unknown,
	preservePaths: readonly (readonly string[])[] = [],
	preserveEmptyRootFields: readonly string[] = []
): T {
	const compact = (item: unknown, path: readonly string[]): unknown => {
		if (Array.isArray(item)) {
			return item;
		}
		if (item === null || typeof item !== "object") {
			return item;
		}
		const entries = Object.entries(item).flatMap(([key, child]) => {
			const childPath = [...path, key];
			const preserve = preservePaths.some(
				(p) =>
					p.length === childPath.length &&
					p.every((part, i) => part === childPath[i])
			);
			const compacted = preserve ? child : compact(child, childPath);
			if (compacted === undefined) {
				return [];
			}
			if (
				!preserve &&
				!(path.length === 0 && preserveEmptyRootFields.includes(key)) &&
				typeof compacted === "object" &&
				compacted !== null &&
				!Array.isArray(compacted) &&
				Object.keys(compacted).length === 0
			) {
				return [];
			}
			return [[key, compacted]];
		});
		return Object.fromEntries(entries);
	};
	return compact(value, []) as T;
}

function parseJson<T>(input: string, flagName: string): T {
	const flag = flagName.startsWith("--") ? flagName : `--${flagName}`;
	try {
		return JSON.parse(input) as T;
	} catch {
		throw new Error(`Invalid JSON in ${flag}. Expected valid JSON.`);
	}
}

/** Parse the inline JSON passed to the whole-body flag. */
export function parseBody<T = unknown>(
	input: string,
	requiredMaps: readonly { path: readonly string[]; flag: string }[] = [],
	maxItems?: number
): T {
	const body = parseJson<unknown>(input, "body");
	if (maxItems !== undefined && Array.isArray(body) && body.length > maxItems) {
		throw new Error(
			`--body must contain at most ${maxItems} items (received ${body.length}).`
		);
	}
	for (const { path, flag } of requiredMaps) {
		let value: unknown = body;
		for (const key of path) {
			value =
				isJsonObject(value) && Object.hasOwn(value, key)
					? value[key]
					: undefined;
		}
		if (!isJsonObject(value)) {
			throw new Error(
				`--body must include a JSON object at ${path.join(".")} (for --${flag}).`
			);
		}
	}
	return body as T;
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function requireBooleanBodyLiterals<T>(
	body: T,
	literals: Record<string, boolean>
): T {
	for (const [field, expected] of Object.entries(literals)) {
		if (
			!isJsonObject(body) ||
			!Object.hasOwn(body, field) ||
			body[field] !== expected
		) {
			throw new Error(`The request body must set ${field} to ${expected}.`);
		}
	}
	return body;
}

/** Body positionals still identify the subject when --body supplies other fields. */
export function mergeBodyPositionals(
	body: unknown,
	positionals: readonly { name: string; field: string; value: unknown }[]
): unknown {
	// Yargs supplies [] for an omitted optional variadic positional.
	const supplied = positionals.filter(
		({ value }) =>
			value !== undefined && !(Array.isArray(value) && value.length === 0)
	);
	if (supplied.length === 0) {
		return body;
	}
	if (!isJsonObject(body)) {
		throw new Error(
			"--body must be a JSON object when combined with body positional arguments."
		);
	}
	for (const { name, field, value } of supplied) {
		if (Object.hasOwn(body, field) && !isDeepStrictEqual(body[field], value)) {
			throw new Error(
				`The <${name}> positional conflicts with "${field}" in --body.`
			);
		}
	}
	return {
		...body,
		...Object.fromEntries(supplied.map(({ field, value }) => [field, value])),
	};
}

/** Keep JSON primitive types when a body flag accepts more than one scalar type. */
export function parseScalarValue(
	input: unknown,
	flagName: string
): string | number | boolean | undefined {
	if (input === undefined) {
		return undefined;
	}
	const flag = flagName.startsWith("--") ? flagName : `--${flagName}`;
	if (typeof input !== "string") {
		throw new Error(`${flag} must be provided once as a scalar value.`);
	}
	let value: unknown;
	try {
		value = JSON.parse(input);
	} catch {
		return input;
	}
	if (
		typeof value !== "string" &&
		typeof value !== "number" &&
		typeof value !== "boolean"
	) {
		throw new Error(`${flag} must be a JSON scalar or plain string.`);
	}
	return value;
}

/** Parse a map as one JSON object, retaining its keys and values verbatim. */
export function parseJsonMap(
	input: unknown,
	flagName: string,
	required = false
): Record<string, unknown> | undefined {
	const flag = flagName.startsWith("--") ? flagName : `--${flagName}`;
	if (input === undefined) {
		if (required) {
			throw new Error(
				`${flag} is required (or pass --body with this field set).`
			);
		}
		return undefined;
	}
	if (typeof input !== "string") {
		throw new Error(`${flag} must be provided once as a JSON object.`);
	}
	const value = parseJson<unknown>(input, flagName);
	if (!isJsonObject(value)) {
		throw new Error(`${flag} must be a JSON object.`);
	}
	return value;
}

/**
 * Parse one JSON-valued object-array body flag.
 *
 * Forge keeps request-body arrays of objects intact instead of
 * flattening their item properties. The generated command therefore accepts
 * the whole array as one JSON string and validates only the shape
 * Forge promises: an array whose every item is a non-null JSON object. The API
 * remains responsible for validating each object's schema.
 */
export function parseObjectArray(
	input: unknown,
	flagName: string
): Record<string, unknown>[] | undefined;
export function parseObjectArray(
	input: unknown,
	flagName: string,
	allowNull: true
): Record<string, unknown>[] | null | undefined;
export function parseObjectArray(
	input: unknown,
	flagName: string,
	allowNull = false
): Record<string, unknown>[] | null | undefined {
	return parseStructuredArray(input, flagName, "objects", allowNull) as
		| Record<string, unknown>[]
		| null
		| undefined;
}

/** Parse an array of arrays without flattening its nested JSON values. */
export function parseNestedArray(
	input: unknown,
	flagName: string
): unknown[][] | undefined {
	return parseStructuredArray(input, flagName, "arrays") as
		| unknown[][]
		| undefined;
}

function parseStructuredArray(
	input: unknown,
	flagName: string,
	items: "objects" | "arrays",
	allowNull = false
): unknown[] | null | undefined {
	if (input === undefined) {
		return undefined;
	}

	const flag = flagName.startsWith("--") ? flagName : `--${flagName}`;
	if (typeof input !== "string") {
		throw new Error(
			`${flag} must be provided once as a JSON array of ${items}.`
		);
	}
	const value = parseJson<unknown>(input, flagName);
	if (allowNull && value === null) {
		return null;
	}
	if (
		!Array.isArray(value) ||
		value.some((item) =>
			items === "arrays" ? !Array.isArray(item) : !isJsonObject(item)
		)
	) {
		throw new Error(
			`${flag} must be a JSON array of ${items}${allowNull ? " or null" : ""}.`
		);
	}
	return value;
}
