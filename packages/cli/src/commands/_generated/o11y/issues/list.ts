import operation from "../../_operations/o11y/issues/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage("$0 o11y issues list\n\nList detected issues.")
		.option("page", { type: "number", description: "Page" })
		.coerce("page", finiteNumber("--page"))
		.option("per-page", { type: "number", description: "PerPage" })
		.coerce("per-page", finiteNumber("--per-page"))
		.option("order", {
			type: "string",
			description: "Order",
			choices: ["asc", "desc"],
		})
		.option("order-by", {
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
		})
		.option("search", { type: "string", description: "Search" })
		.option("service", { type: "string", description: "Service" })
		.option("type", { type: "string", description: "Type" })
		.option("status", {
			type: "string",
			description: "Status",
			choices: ["active", "resolved", "ignored"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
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
					await client.preview(
						operation,
						{ account_id: accountId, ...queryParams },
						{
							command: "cf o11y issues list",
							path: "/accounts/{account_id}/workers/observability/issues",
							pathParams: {},
							query: true,
						}
					);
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
