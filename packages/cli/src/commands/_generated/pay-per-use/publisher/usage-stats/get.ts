import operation from "../../../_operations/pay-per-use/publisher/usage-stats/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 pay-per-use publisher usage-stats get\n\nReturns publisher usage reported by buyers under deals over an explicit UTC range of at most 90 days, grouped by buyer and price agreement, plus the publisher's account-wide billable accumulated and incoming earnings. Ranges up to and including 7 days use hourly data points; longer ranges use daily data points. Buyers and their data points are paginated, while totals cover every buyer in the range. The balance buckets are not affected by the range or buyer filter."
		),
		{
			since: {
				type: "string",
				description:
					"Requested inclusive beginning of the statistics range as an RFC3339 timestamp.",
				demandOption: true,
			},
			until: {
				type: "string",
				description:
					"Requested exclusive end of the statistics range as an RFC3339 timestamp.",
				demandOption: true,
			},
			"buyer-id": {
				type: "string",
				description: "Reports only this buyer, totals included.",
			},
			page: {
				type: "number",
				description: "Page number.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Results per page.",
				defaultDescription: "100",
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
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf pay-per-use publisher usage-stats get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/pay-per-use/publisher/usage-stats`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
