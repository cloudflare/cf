import operation from "../../../_operations/pay-per-use/publisher/usage-stats/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/pay-per-use.ts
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
		.usage(
			"$0 pay-per-use publisher usage-stats get\n\nReturns publisher usage reported by buyers under deals over an explicit UTC range of at most 90 days, grouped by buyer and price agreement, plus the publisher's account-wide billable accumulated and incoming earnings. Ranges up to and including 7 days use hourly data points; longer ranges use daily data points. Buyers and their data points are paginated, while totals cover every buyer in the range. The balance buckets are not affected by the range or buyer filter."
		)
		.option("since", {
			type: "string",
			description:
				"Requested inclusive beginning of the statistics range as an RFC3339 timestamp.",
			demandOption: true,
		})
		.option("until", {
			type: "string",
			description:
				"Requested exclusive end of the statistics range as an RFC3339 timestamp.",
			demandOption: true,
		})
		.option("buyer-id", {
			type: "string",
			description: "Reports only this buyer, totals included.",
		})
		.option("page", { type: "number", description: "Page number." })
		.coerce("page", finiteNumber("--page"))
		.option("per-page", { type: "number", description: "Results per page." })
		.coerce("per-page", finiteNumber("--per-page"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get",
	describe: "Get pay-per-use usage statistics for a publisher",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pay-per-use publisher usage-stats get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					since: argv["since"],
					until: argv["until"],
					buyer_id: argv["buyer-id"],
					page: argv["page"],
					per_page: argv["per-page"],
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
							command: "cf pay-per-use publisher usage-stats get",
							path: "/accounts/{account_id}/pay-per-use/publisher/usage-stats",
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
