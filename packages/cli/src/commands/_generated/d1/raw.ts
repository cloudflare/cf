import operation from "../_operations/d1/raw.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * raw command
 * @generated from apis/overlays/d1.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 d1 raw <database-id>\n\nExecute a SQL query against a D1 database and return result rows as arrays rather than objects. This is a performance-optimized version of the /query endpoint."
			)
			.positional("database-id", {
				type: "string",
				description: "D1 database identifier (UUID).",
				demandOption: true,
			}),
		{
			params: { type: "string", array: true, description: "The params field" },
			sql: {
				type: "string",
				description:
					"Your SQL query. Supports multiple statements, joined by semicolons, which will be executed as a batch.",
			},
			batch: {
				type: "string",
				description:
					'The batch field. Provide as a JSON array of objects. Shape: [{"sql": string, "params"?: [string]}]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). A single query object or a batch query object",
			},
		}
	)
		.conflicts("params", ["batch"])
		.implies("params", ["sql"])
		.conflicts("sql", ["batch"])
		.conflicts("batch", ["params", "sql"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "raw <database-id>",
	describe: "Raw D1 Database query",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "d1 raw",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf d1 raw",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "database-id": String(argv["database-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								database_id: argv["database-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Loading`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							database_id: argv["database-id"],
						})
					);
					formatOutput(result, { successLabel: `Loaded` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					params: argv["params"],
					sql: argv["sql"],
					batch: parseObjectArray(argv["batch"], "batch"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf d1 raw",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "database-id": String(argv["database-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							database_id: argv["database-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						database_id: argv["database-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
