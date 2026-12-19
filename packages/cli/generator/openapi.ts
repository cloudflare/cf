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

function resolvedParameter(
	openapi: ForgeOpenApiDocument,
	parameter: unknown
): Record<string, unknown> | undefined {
	if (!isRecord(parameter)) {
		return undefined;
	}
	const ref = parameter["$ref"];
	if (typeof ref !== "string") {
		return parameter;
	}
	const prefix = "#/components/parameters/";
	if (!ref.startsWith(prefix)) {
		return undefined;
	}
	const name = ref
		.slice(prefix.length)
		.replaceAll("~1", "/")
		.replaceAll("~0", "~");
	const resolved = openapi.components?.parameters?.[name];
	return isRecord(resolved) ? resolved : undefined;
}

function allowReservedPathParameters(
	openapi: ForgeOpenApiDocument,
	parameters: unknown[] | undefined
): string[] {
	const names: string[] = [];
	for (const parameter of parameters ?? []) {
		const resolved = resolvedParameter(openapi, parameter);
		if (
			resolved?.["in"] === "path" &&
			resolved["allowReserved"] === true &&
			typeof resolved["name"] === "string"
		) {
			names.push(resolved["name"]);
		}
	}
	return names;
}

/**
 * Forge drops `allowReserved`, so copy it from path parameters into
 * `x-forge-params`, which Forge passes through to the plugin. The plugin
 * encodes such a value segment by segment, keeping its slashes literal
 * instead of percent-encoding them as `%2F`.
 */
export function preservePathParameterAllowReserved(
	openapi: ForgeOpenApiDocument
): void {
	for (const pathItem of Object.values(openapi.paths ?? {})) {
		if (!pathItem) {
			continue;
		}
		const shared = allowReservedPathParameters(openapi, pathItem.parameters);
		for (const method of HTTP_METHODS) {
			const operation = pathItem[method];
			if (!operation) {
				continue;
			}
			const names = [
				...shared,
				...allowReservedPathParameters(openapi, operation.parameters),
			];
			if (names.length === 0) {
				continue;
			}
			const existing = operation["x-forge-params"];
			const params = isRecord(existing) ? existing : {};
			operation["x-forge-params"] = params;
			for (const name of names) {
				const entry = params[name];
				const overrides = isRecord(entry) ? entry : {};
				overrides["allowReserved"] = true;
				params[name] = overrides;
			}
		}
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
