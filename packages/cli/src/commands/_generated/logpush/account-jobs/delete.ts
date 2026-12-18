import operation from "../../_operations/logpush/account-jobs/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/logpush.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId, getZoneId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 logpush account-jobs delete <job-id>\n\nDeletes a Logpush job.\n\nRuns against your account. Pass --zone to run against a zone instead. CLOUDFLARE_ZONE_ID is ignored."
		)
		.positional("job-id", {
			type: "string",
			description: "Unique id of the job.",
			demandOption: true,
		})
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
	command: "delete <job-id>",
	describe: "Delete Logpush job",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "logpush account-jobs delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							job_id: argv["job-id"],
						},
						{
							command: "cf logpush account-jobs delete",
							path: "/{account_or_zone}/{account_or_zone_id}/logpush/jobs/{job_id}",
							pathParams: {
								account_or_zone: "account-or-zone",
								account_or_zone_id: "account-or-zone-id",
								job_id: "job-id",
							},
						}
					);
					return;
				}
				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation deletes the Logpush job.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						account_or_zone: accountOrZone,
						account_or_zone_id: accountOrZoneId,
						job_id: argv["job-id"],
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
