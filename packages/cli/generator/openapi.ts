export const HTTP_METHODS = [
	"get",
	"put",
	"post",
	"delete",
	"options",
	"head",
	"patch",
	"trace",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** An operation of the OpenAPI document, with Forge's extensions. */
export type OpenApiOperation = Record<string, unknown> & {
	operationId?: string;
	responses?: Record<string, unknown>;
	parameters?: unknown[];
};

type OpenApiPathItem = Partial<Record<HttpMethod, OpenApiOperation>> & {
	parameters?: unknown[];
};

/** The OpenAPI document, with Forge extensions, the commands are generated from. */
export interface ForgeOpenApiDocument {
	paths?: Record<string, OpenApiPathItem | undefined>;
	components?: { parameters?: Record<string, unknown> } & Record<
		string,
		unknown
	>;
	"x-forge-commands"?: Record<string, unknown>;
	[key: string]: unknown;
}

export function preserveAliasPermissions(openapi: ForgeOpenApiDocument): void {
	for (const pathItem of Object.values(openapi.paths ?? {})) {
		for (const method of HTTP_METHODS) {
			const operation = pathItem?.[method];
			const aliases = operation?.["x-forge-aliases"];
			const groups = operation?.["x-api-token-group"];
			if (Array.isArray(aliases) && Array.isArray(groups)) {
				for (const alias of aliases) {
					if (isRecord(alias)) {
						alias["x-api-token-group"] ??= groups;
					}
				}
			}
		}
	}
}

function preserveParameterDeprecation(parameter: unknown): void {
	if (
		isRecord(parameter) &&
		(parameter["in"] === "query" || parameter["in"] === "header") &&
		isRecord(parameter["schema"]) &&
		parameter["schema"]["deprecated"] === true
	) {
		parameter["deprecated"] = true;
	}
}

/**
 * Forge reads deprecation from parameter fields and named schemas. Copy
 * inline schema deprecation to the parameter before Forge resolves it.
 */
export function preserveParameterSchemaDeprecations(
	openapi: ForgeOpenApiDocument
): void {
	Object.values(openapi.components?.parameters ?? {}).forEach(
		preserveParameterDeprecation
	);
	for (const pathItem of Object.values(openapi.paths ?? {})) {
		if (Array.isArray(pathItem?.parameters)) {
			pathItem.parameters.forEach(preserveParameterDeprecation);
		}
		for (const method of HTTP_METHODS) {
			const parameters = pathItem?.[method]?.parameters;
			if (Array.isArray(parameters)) {
				parameters.forEach(preserveParameterDeprecation);
			}
		}
	}
}
