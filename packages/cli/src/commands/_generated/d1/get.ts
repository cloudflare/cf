import operation from "../_operations/d1/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/d1.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage("$0 d1 get <database-id>\n\nGet details for a specific D1 database.")
		.positional("database-id", {
			type: "string",
			description: "Database ID",
			demandOption: true,
		})
		.option("fields", {
			type: "string",
			array: true,
			description:
				"Comma-separated list of fields to include in the response. When omitted,\nall fields are returned.",
			choices: [
				"uuid",
				"name",
				"created_at",
				"version",
				"jurisdiction",
				"num_tables",
				"file_size",
				"running_in_region",
				"read_replication",
			],
		})
		.coerce("fields", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <database-id>",
	describe: "Get D1 Database",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "d1 get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					fields: argv["fields"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							database_id: argv["database-id"],
							...queryParams,
						},
						{
							command: "cf d1 get",
							path: "/accounts/{account_id}/d1/database/{database_id}",
							pathParams: { database_id: "database-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						database_id: argv["database-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
