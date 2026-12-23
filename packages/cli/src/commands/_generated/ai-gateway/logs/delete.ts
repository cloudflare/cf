import operation from "../../_operations/ai-gateway/logs/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ai-gateway logs delete <gateway-id>\n\nDeletes gateway log entries matching the specified criteria."
			)
			.positional("gateway-id", {
				type: "string",
				description: "Unique identifier of the AI Gateway within the account.",
				demandOption: true,
			}),
		{
			"order-by": {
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
				defaultDescription: '"created_at"',
			},
			"order-by-direction": {
				type: "string",
				description: "Order by direction",
				choices: ["asc", "desc"],
				defaultDescription: '"asc"',
			},
			filters: { type: "string", array: true, description: "Filters" },
			limit: {
				type: "number",
				description: "Limit",
				defaultDescription: "10000",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
				default: false,
			},
		}
	).coerce("limit", finiteNumber("--limit"));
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
					await formatDryRun({
						command: "cf ai-gateway logs delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							...queryParams,
						}),
					});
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
