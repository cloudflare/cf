import operation from "../../../_operations/ai-gateway/policies/usage/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/ai-gateway.ts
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
			"$0 ai-gateway policies usage get <id>\n\nReturns the spend and request count a policy matched in a time range, broken down by each value of the policy's actor dimensions. Costs are in USD. Without `end`, the range ends now. Without `start`, it starts at the beginning of the last `period` that starts before `end` for a `named-interval` limit, `window` seconds before `end` for a `fixed` or `sliding` limit, or 7 days before `end` for any other policy, and never more than 90 days before `end`. The range can't exceed 90 days."
		)
		.positional("id", {
			type: "string",
			description: "The policy ID.",
			demandOption: true,
		})
		.option("gateway-id", {
			type: "string",
			description: "The gateway ID.",
			demandOption: true,
		})
		.option("start", {
			type: "string",
			description:
				"The start of the range. The operation describes the default.",
		})
		.option("end", {
			type: "string",
			description: "The end of the range. Defaults to now.",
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
	describe: "Get policy usage",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway policies usage get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					start: argv["start"],
					end: argv["end"],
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
							id: argv["id"],
							...queryParams,
						},
						{
							command: "cf ai-gateway policies usage get",
							path: "/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/policies/{id}/usage",
							pathParams: { gateway_id: "gateway-id", id: "id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						id: argv["id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
