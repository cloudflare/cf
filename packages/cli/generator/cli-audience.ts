import {
	HTTP_METHODS,
	isRecord,
	type ForgeOpenApiDocument,
} from "./openapi.js";

export function explicitlyTargetsCli(audiences: unknown): boolean {
	const values = Array.isArray(audiences) ? audiences : [audiences];
	return values.includes("cf-cli");
}

/**
 * An operation without an explicit audience is available to every consumer.
 * Once audiences are declared, the operation must opt in to the cf CLI.
 */
export function includesCliAudience(
	operation: Record<string, unknown>
): boolean {
	const audiences = operation["x-fern-audiences"];
	return (
		audiences === undefined ||
		audiences === null ||
		explicitlyTargetsCli(audiences)
	);
}

/**
 * Remove operations that explicitly target audiences other than `cf-cli`.
 */
export function filterForCliAudience(openapi: ForgeOpenApiDocument): number {
	let excluded = 0;

	for (const pathItem of Object.values(openapi.paths ?? {})) {
		if (!isRecord(pathItem)) {
			continue;
		}

		for (const method of HTTP_METHODS) {
			const operation = pathItem[method];
			if (!isRecord(operation) || includesCliAudience(operation)) {
				continue;
			}

			delete pathItem[method];
			excluded++;
		}
	}

	return excluded;
}
