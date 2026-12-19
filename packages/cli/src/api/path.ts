/**
 * A path parameter value already encoded segment by segment, for `path` to
 * insert as it is: its slashes stay literal instead of becoming `%2F`.
 */
export class PathSegments {
	constructor(readonly encoded: string) {}
}

/**
 * Encodes `value` as path segments joined by literal slashes, for a
 * parameter whose schema allows reserved characters (`allowReserved`):
 *
 * ```ts
 * path`/objects/${pathSegments(request.object_key)}`
 * ```
 *
 * `null` and `undefined` are spelt out, as `String` spells them.
 */
export function pathSegments(value: unknown): PathSegments {
	return new PathSegments(
		String(value)
			.split("/")
			.map((segment) => encodeURIComponent(segment))
			.join("/")
	);
}

/**
 * Builds a request path from a template literal, encoding each substituted
 * value as a path segment:
 *
 * ```ts
 * path`/zones/${request.zone_id}/dns_records`
 * ```
 *
 * A `pathSegments` value is inserted already encoded. `null` and
 * `undefined` are spelt out, as `String` spells them.
 */
export function path(
	strings: TemplateStringsArray,
	...params: readonly unknown[]
): string {
	let result = strings[0] ?? "";
	for (const [i, param] of params.entries()) {
		const encoded =
			param instanceof PathSegments
				? param.encoded
				: encodeURIComponent(String(param));
		result += encoded + (strings[i + 1] ?? "");
	}
	return result;
}
