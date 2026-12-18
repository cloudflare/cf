import operation from "../../_operations/ai-gateway/logs/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-gateway logs delete <gateway-id>\n\nDeletes gateway log entries matching the specified criteria."
		)
		.positional("gateway-id", {
			type: "string",
			description: "Unique identifier of the AI Gateway within the account.",
			demandOption: true,
		})
		.option("order-by", {
			type: "string",
			description: "Order by",
			choices: [
				"created_at",
				"provider",
				"model",
				"model_type",
				"success",
				"cached",
				"cost",
				"tokens_in",
				"tokens_out",
				"duration",
				"feedback",
			],
		})
		.option("order-by-direction", {
			type: "string",
			description: "Order by direction",
			choices: ["asc", "desc"],
		})
		.option("filters", { type: "string", array: true, description: "Filters" })
		.option("limit", { type: "number", description: "Limit" })
		.coerce("limit", finiteNumber("--limit"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("force", {
			type: "boolean",
			alias: "f",
			description: "Skip confirmation (useful in scripts and CI)",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "delete <gateway-id>",
	describe: "Delete Gateway Logs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway logs delete",
				classification: {
					safeFlags: ["order-by", "order-by-direction", "dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					order_by: argv["order-by"],
					order_by_direction: argv["order-by-direction"],
					filters: argv["filters"],
					limit: argv["limit"],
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
							gateway_id: argv["gateway-id"],
							...queryParams,
						},
						{
							command: "cf ai-gateway logs delete",
							path: "/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/logs",
							pathParams: { gateway_id: "gateway-id" },
							query: true,
						}
					);
					return;
				}
				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This permanently deletes every stored log entry on the gateway that matches the filters. Deleted logs cannot be recovered.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
