import operation from "../../_operations/basin-catalog/maintenance-configs/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/basin-catalog.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 basin-catalog maintenance-configs update <bucket-name>\n\nUpdate the maintenance configuration for a catalog. This allows you to enable or disable compaction and adjust target file sizes for optimization."
			)
			.positional("bucket-name", {
				type: "string",
				description: "Specifies the R2 bucket name.",
				demandOption: true,
			}),
		{
			"compaction-state": {
				type: "string",
				description: "Specifies the state of maintenance operations.",
				choices: ["enabled", "disabled"],
			},
			"compaction-target-size-mb": {
				type: "string",
				description:
					'Sets the target file size for compaction in megabytes. Defaults to "128".',
				choices: ["64", "128", "256", "512"],
			},
			"snapshot-expiration-max-snapshot-age": {
				type: "string",
				description: "Updates the maximum age for snapshots optionally.",
			},
			"snapshot-expiration-min-snapshots-to-keep": {
				type: "number",
				description:
					"Updates the minimum number of snapshots to retain optionally.",
			},
			"snapshot-expiration-state": {
				type: "string",
				description: "Specifies the state of maintenance operations.",
				choices: ["enabled", "disabled"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Contains request to update catalog maintenance configuration.",
			},
		}
	).coerce(
		"snapshot-expiration-min-snapshots-to-keep",
		finiteNumber("--snapshot-expiration-min-snapshots-to-keep")
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <bucket-name>",
	describe: "Update catalog maintenance configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "basin-catalog maintenance-configs update",
				classification: {
					safeFlags: [
						"compaction-state",
						"compaction-target-size-mb",
						"snapshot-expiration-state",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf basin-catalog maintenance-configs update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/basin-catalog/${argv["bucket-name"] == null ? "<bucket-name>" : encodeURIComponent(String(argv["bucket-name"]))}/maintenance-configs`,
						pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										compaction: {
											state: argv["compaction-state"],
											target_size_mb: argv["compaction-target-size-mb"],
										},
										snapshot_expiration: {
											max_snapshot_age:
												argv["snapshot-expiration-max-snapshot-age"],
											min_snapshots_to_keep:
												argv["snapshot-expiration-min-snapshots-to-keep"],
											state: argv["snapshot-expiration-state"],
										},
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					compaction: {
						state: argv["compaction-state"],
						target_size_mb: argv["compaction-target-size-mb"],
					},
					snapshot_expiration: {
						max_snapshot_age: argv["snapshot-expiration-max-snapshot-age"],
						min_snapshots_to_keep:
							argv["snapshot-expiration-min-snapshots-to-keep"],
						state: argv["snapshot-expiration-state"],
					},
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						bucket_name: argv["bucket-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
