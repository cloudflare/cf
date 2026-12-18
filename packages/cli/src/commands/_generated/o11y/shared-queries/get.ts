import operation from "../../_operations/o11y/shared-queries/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 o11y shared-queries get <id>\n\nShared queries store the results of a previously run query, allowing you to share the results with others."
		)
		.positional("id", {
			type: "string",
			description: "Specify the ID of the shared query.",
			demandOption: true,
		})
		.option("view", {
			type: "string",
			description:
				"Select the view of the query result to return, defaults to events.",
			choices: ["events", "invocations", "calculations"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <id>",
	describe: "View a query that has been shared",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y shared-queries get",
				classification: {
					safeFlags: ["view", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					view: argv["view"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ account_id: accountId, id: argv["id"], ...queryParams },
						{
							command: "cf o11y shared-queries get",
							path: "/accounts/{account_id}/workers/observability/shared/query/{id}",
							pathParams: { id: "id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						id: argv["id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
