import operation from "../../_operations/security-insights/count/by-partner.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * by-partner command
 * @generated from apis/overlays/security-insights.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId, getZoneId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 security-insights count by-partner\n\nRetrieves the uncapped count of active, non-dismissed, unclassified RiskRecon insights for the account or zone.\n\nRuns against your account. Pass --zone to run against a zone instead. CLOUDFLARE_ZONE_ID is ignored."
		)
		.option("source", {
			type: "string",
			description: "Source",
			choices: ["riskrecon"],
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "by-partner",
	describe: "Retrieves a Partner Security Center Insight Count",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "security-insights count by-partner",
				classification: {
					safeFlags: ["source", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					source: argv["source"],
				};
				const client = await createCommandClient(argv);
				const accountOrZone = argv.zone === undefined ? "accounts" : "zones";
				const accountOrZoneId =
					accountOrZone === "zones"
						? await getZoneId({ zone: argv.zone }, client, {
								quiet: argv.quiet,
								dryRun: argv.dryRun,
							})
						: argv.local
							? LOCAL_ACCOUNT_ID
							: await getAccountId({ dryRun: argv.dryRun });
				if (accountOrZone === "zones") {
					argv.zoneId = accountOrZoneId;
				} else {
					argv.accountId = accountOrZoneId;
				}

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_or_zone: accountOrZone,
							account_or_zone_id: accountOrZoneId,
							...queryParams,
						},
						{
							command: "cf security-insights count by-partner",
							path: "/{account_or_zone}/{account_or_zone_id}/security-center/insights/partner-count",
							pathParams: {
								account_or_zone: "account-or-zone",
								account_or_zone_id: "account-or-zone-id",
							},
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_or_zone: accountOrZone,
						account_or_zone_id: accountOrZoneId,
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
