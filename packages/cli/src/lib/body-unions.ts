import {
	jsonPointer,
	validateJsonSchema,
	type JsonSchema,
} from "./schema-flags.js";

const MAX_REPORTED_ALTERNATIVES = 10;

type BodyFlag = {
	readonly path: readonly string[];
	readonly name: string;
};

type BodyUnion = {
	readonly path: readonly string[];
} & (
	| {
			readonly selector: string;
			readonly variants: readonly {
				readonly values: readonly (string | number | boolean)[];
				readonly schema: JsonSchema;
			}[];
	  }
	| { readonly schema: JsonSchema }
	| {
			readonly alternatives: readonly JsonSchema[];
			readonly flags: readonly BodyFlag[];
	  }
);

function readBodyPath(body: unknown, path: readonly string[]): unknown {
	let value = body;
	for (const key of path) {
		value =
			value !== null && typeof value === "object" && Object.hasOwn(value, key)
				? (value as Record<string, unknown>)[key]
				: undefined;
	}
	return value;
}

function describeFlagError(
	error: string,
	flags: readonly BodyFlag[],
	value: unknown
): string {
	const rejectedSuffix = "` is not allowed";
	const rejectedPrefix = error.endsWith(rejectedSuffix)
		? `${error.slice(0, -rejectedSuffix.length)}/`
		: undefined;
	const rejectedFlags: string[] = [];
	for (const { path, name } of flags) {
		const pointer = jsonPointer(path);
		if (error.startsWith(`${pointer} `)) {
			return `${name}${error.slice(pointer.length)}`;
		}
		const prefix = pointer.slice(0, -1);
		if (error.startsWith(`${prefix}/`)) {
			const end = error.indexOf("` ", prefix.length);
			if (end !== -1) {
				return `${name} (\`${error.slice(prefix.length, end + 1)})${error.slice(end + 1)}`;
			}
		}
		if (
			rejectedPrefix !== undefined &&
			pointer.startsWith(rejectedPrefix) &&
			readBodyPath(value, path) !== undefined
		) {
			rejectedFlags.push(name);
		}
	}
	return rejectedFlags.length === 0
		? error
		: `${rejectedFlags.join(", ")} ${rejectedFlags.length === 1 ? "is" : "are"} not allowed`;
}

function describeAlternativeErrors(
	results: string[][],
	flags: readonly BodyFlag[],
	value: unknown
): string {
	const reported =
		results.length > MAX_REPORTED_ALTERNATIVES
			? results
					.toSorted((left, right) => left.length - right.length)
					.slice(0, MAX_REPORTED_ALTERNATIVES)
			: results;
	const omitted = results.length - reported.length;
	const sections = [
		"Invalid request body: flags must match at least one allowed shape.",
		"Fix all errors in one alternative:",
		...reported.map((errors, index) =>
			[
				`Alternative ${index + 1}:`,
				...errors.map((error) => `- ${describeFlagError(error, flags, value)}`),
			].join("\n")
		),
	];
	if (omitted > 0) {
		sections.push(
			`Showing the ${reported.length} alternatives with the fewest errors (${omitted} omitted).`
		);
	}
	sections.push(
		"Pass --body with a complete request body if it cannot be supplied as flags."
	);
	return sections.join("\n\n");
}

/** Validate unions after flags have been assembled into their wire shape. */
export function validateBodyUnions<T>(
	body: T,
	unions: readonly BodyUnion[]
): T {
	for (const union of unions) {
		const value = readBodyPath(body, union.path);
		if (value === undefined) {
			continue;
		}
		if ("alternatives" in union) {
			const results = union.alternatives.map((branch) =>
				validateJsonSchema(branch, value)
			);
			if (results.some((errors) => errors.length === 0)) {
				continue;
			}
			throw new Error(describeAlternativeErrors(results, union.flags, value));
		}
		let constraint: JsonSchema;
		if ("schema" in union) {
			constraint = union.schema;
		} else {
			const selected =
				value !== null && typeof value === "object"
					? (value as Record<string, unknown>)[union.selector]
					: undefined;
			const variant = union.variants.find((v) =>
				v.values.some((choice) => choice === selected)
			);
			constraint = variant?.schema ?? {
				oneOf: union.variants.map((v) => v.schema),
			};
		}
		const errors = validateJsonSchema(constraint, value);
		if (errors.length > 0) {
			throw new Error(
				`Invalid ${union.path.join(".") || "request body"}: ${errors.join("; ")}. Pass --body with a complete request body if it cannot be supplied as flags.`
			);
		}
	}
	return body;
}
