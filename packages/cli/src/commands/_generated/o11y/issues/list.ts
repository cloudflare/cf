import operation from "../../_operations/o11y/issues/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage("$0 o11y issues list\n\nList detected issues."),
		{
			page: { type: "number", description: "Page" },
			"per-page": { type: "number", description: "PerPage" },
			order: { type: "string", description: "Order", choices: ["asc", "desc"] },
			"order-by": {
				type: "string",
				description: "OrderBy",
				choices: [
					"id",
					"service",
					"title",
					"type",
					"status",
					"statusUpdated",
					"count",
					"firstObserved",
					"lastObserved",
					"created",
					"updated",
				],
			},
			search: { type: "string", description: "Search" },
			service: { type: "string", description: "Service" },
			type: { type: "string", description: "Type" },
			status: {
				type: "string",
				description: "Status",
				choices: ["active", "resolved", "ignored"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List detected issues",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y issues list",
				classification: {
					safeFlags: ["order", "order-by", "status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					perPage: argv["per-page"],
					order: argv["order"],
					orderBy: argv["order-by"],
					search: argv["search"],
					service: argv["service"],
					type: argv["type"],
					status: argv["status"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf o11y issues list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {},
						request: client.prepare(operation, {
							account_id: accountId,
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
