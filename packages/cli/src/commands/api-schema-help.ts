import { loadMeta, type ApiTokenPermissions } from "../lib/metadata.js";
import { wrapPlain } from "../lib/ui/blocks.js";
import { theme } from "../lib/ui/theme.js";
import { ApiError } from "#api";

interface SchemaIndex {
	schemas: Record<string, { path: string; permissions?: ApiTokenPermissions }>;
}

function isSchemaIndex(value: unknown): value is SchemaIndex {
	return (
		value !== null &&
		typeof value === "object" &&
		"schemas" in value &&
		typeof value.schemas === "object" &&
		value.schemas !== null &&
		!Array.isArray(value.schemas)
	);
}

function commandSchema(command: string) {
	const metadata = loadMeta(import.meta.url, "schemas.json", isSchemaIndex);
	const schema =
		metadata && Object.hasOwn(metadata.schemas, command)
			? metadata.schemas[command]
			: undefined;
	if (typeof schema?.path !== "string") {
		return undefined;
	}
	const groups = schema.permissions?.anyOf;
	return Array.isArray(groups) &&
		groups.length &&
		groups.every((group) => typeof group === "string")
		? schema
		: { path: schema.path, permissions: undefined };
}

function permissionText(
	permissions: ApiTokenPermissions,
	command?: string
): string {
	const groups = permissions.anyOf;
	if (groups.length > 12) {
		return command
			? `For all ${groups.length} accepted API token permissions, run 'cf schema ${command}'.`
			: `API token permissions: any one of ${groups.length} groups listed in the schema.`;
	}
	return groups.length === 1
		? `API token permission: ${groups[0]}`
		: `API token permissions (any one): ${groups.join(", ")}`;
}

export function apiErrorPermissions(error: unknown, command?: string) {
	if (
		!(error instanceof ApiError) ||
		error.statusCode !== 403 ||
		!command ||
		!error.rawResponse?.url
	) {
		return undefined;
	}
	const schema = commandSchema(command);
	if (!schema?.permissions || !URL.canParse(error.rawResponse.url)) {
		return undefined;
	}
	const path = new URL(error.rawResponse.url).pathname
		.replace(/^\/client\/v\d+/, "")
		.split("/");
	const template = schema.path.split("/");
	if (
		path.length !== template.length ||
		!template.every(
			(segment, index) => segment === path[index] || /^\{[^}]+\}$/.test(segment)
		)
	) {
		return undefined;
	}
	return {
		permissions: schema.permissions,
		description: permissionText(schema.permissions, command),
	};
}

export function appendApiSchemaHelp(
	help: string,
	command: string | undefined
): string {
	if (!command) {
		return help;
	}
	const schema = commandSchema(command);
	if (!schema) {
		return help;
	}
	if (schema.permissions) {
		const text = permissionText(schema.permissions);
		help += `\n\n${wrapPlain(text, process.stdout.columns || 80).join("\n")}`;
	}
	const hint = theme.italic(
		`To inspect the exact API request, run ${theme.code(`cf schema ${command}`)}`
	);
	return `${help}\n\n${hint}`;
}
