import { CliExit } from "../lib/cli-exit.js";
/**
 * `cf schema` command
 *
 * Outputs API schema details for agent introspection.
 * Always outputs JSON (this command is for agents).
 */
import { loadMeta, type ApiTokenPermissions } from "../lib/metadata.js";
import { formatOutput } from "../lib/output.js";
import type { CommandModule } from "yargs";
import { commandOptions } from "#lib/file-options.js";

interface ParamInfo {
	/** The wire name. */
	name: string;
	/** The flag or positional that fills it; absent when cf resolves the value itself. */
	flag?: string;
	positional?: true;
	type: string;
	required: boolean;
}

interface SchemaInfo {
	operationId: string;
	permissions?: ApiTokenPermissions;
	httpMethod: string;
	path: string;
	pathParams: ParamInfo[];
	queryParams: ParamInfo[];
	hasRequestBody: boolean;
	requestBodyFields: {
		name: string;
		type: string;
		items?: { type: string };
		required: boolean;
		description: string;
	}[];
}

interface SchemaFile {
	version: string;
	generatedAt: string;
	schemas: Record<string, SchemaInfo>;
}

function isSchemaFile(value: unknown): value is SchemaFile {
	return (
		value !== null &&
		typeof value === "object" &&
		"version" in value &&
		"schemas" in value &&
		typeof (value as Record<string, unknown>).version === "string" &&
		typeof (value as Record<string, unknown>).schemas === "object"
	);
}

interface SchemaArgs {
	command: string[];
	list: boolean;
}

const schema: CommandModule<object, SchemaArgs> & { describe: string } = {
	command: "schema [command..]",
	describe: "Show API schema details for a command",
	builder: (yargs) =>
		commandOptions(
			yargs.positional("command", {
				describe: "Command path segments (e.g., dns records create)",
				type: "string",
				array: true,
				default: [] as string[],
			}),
			{
				list: {
					type: "boolean",
					describe: "List all available schemas",
					default: false,
				},
			}
		),
	handler: async (argv) => {
		const schemas = loadMeta(import.meta.url, "schemas.json", isSchemaFile);
		if (!schemas) {
			throw new CliExit(1, {
				diagnostic:
					"Error: Could not load schemas.json. Run `pnpm generate` first.",
			});
		}

		if (argv.list) {
			// List all schemas with summary info
			const summary = Object.entries(schemas.schemas).map(
				([command, info]) => ({
					command: `cf ${command}`,
					httpMethod: info.httpMethod,
					apiPath: info.path,
					operationId: info.operationId,
				})
			);
			formatOutput(summary);
			return;
		}

		if (argv.command.length === 0) {
			throw new CliExit(1, {
				diagnostic:
					"Usage: cf schema <command...>  or  cf schema --list\nExample: cf schema dns records create",
			});
		}

		const commandPath = argv.command.join(" ");
		const info = schemas.schemas[commandPath];

		if (!info) {
			// Try to find close matches
			const allPaths = Object.keys(schemas.schemas);
			const matches = allPaths.filter(
				(p) => p.includes(commandPath) || commandPath.includes(p)
			);

			const missing = `Schema not found for "${commandPath}".`;
			throw new CliExit(1, {
				diagnostic:
					matches.length > 0
						? [
								`${missing} Did you mean:`,
								...matches.map((match) => `  cf schema ${match}`),
							].join("\n")
						: `${missing} Use --list to see available schemas.`,
			});
		}

		formatOutput(info);
	},
};

export default schema;
