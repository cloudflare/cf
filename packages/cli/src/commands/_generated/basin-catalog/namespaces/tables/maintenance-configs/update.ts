import operation from "../../../../_operations/basin-catalog/namespaces/tables/maintenance-configs/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/basin-catalog.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 basin-catalog namespaces tables maintenance-configs update <table-name>\n\nUpdate the maintenance configuration for a specific table. This allows you to enable or disable compaction and adjust target file sizes for optimization."
		)
		.positional("table-name", {
			type: "string",
			description: "The table name.",
			demandOption: true,
		})
		.option("bucket-name", {
			type: "string",
			description: "Specifies the R2 bucket name.",
			demandOption: true,
		})
		.option("namespace", {
			type: "string",
			description:
				"The namespace identifier (use %1F as separator for nested namespaces).",
			demandOption: true,
		})
		.option("compaction-state", {
			type: "string",
			description: "Specifies the state of maintenance operations.",
			choices: ["enabled", "disabled"],
		})
		.option("compaction-target-size-mb", {
			type: "string",
			description:
				'Sets the target file size for compaction in megabytes. Defaults to "128".',
			choices: ["64", "128", "256", "512"],
		})
		.option("snapshot-expiration-max-snapshot-age", {
			type: "string",
			description: "Updates the maximum age for snapshots optionally.",
		})
		.option("snapshot-expiration-min-snapshots-to-keep", {
			type: "number",
			description:
				"Updates the minimum number of snapshots to retain optionally.",
		})
		.coerce(
			"snapshot-expiration-min-snapshots-to-keep",
			finiteNumber("--snapshot-expiration-min-snapshots-to-keep")
		)
		.option("snapshot-expiration-state", {
			type: "string",
			description: "Specifies the state of maintenance operations.",
			choices: ["enabled", "disabled"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Contains request to update table maintenance configuration.",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <table-name>",
	describe: "Update table maintenance configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "basin-catalog namespaces tables maintenance-configs update",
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
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								bucket_name: argv["bucket-name"],
								namespace: argv["namespace"],
								table_name: argv["table-name"],
							},
							{
								command:
									"cf basin-catalog namespaces tables maintenance-configs update",
								path: "/accounts/{account_id}/basin-catalog/{bucket_name}/namespaces/{namespace}/tables/{table_name}/maintenance-configs",
								pathParams: {
									bucket_name: "bucket-name",
									namespace: "namespace",
									table_name: "table-name",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
							namespace: argv["namespace"],
							table_name: argv["table-name"],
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
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
							namespace: argv["namespace"],
							table_name: argv["table-name"],
						},
						{
							command:
								"cf basin-catalog namespaces tables maintenance-configs update",
							path: "/accounts/{account_id}/basin-catalog/{bucket_name}/namespaces/{namespace}/tables/{table_name}/maintenance-configs",
							pathParams: {
								bucket_name: "bucket-name",
								namespace: "namespace",
								table_name: "table-name",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						bucket_name: argv["bucket-name"],
						namespace: argv["namespace"],
						table_name: argv["table-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
