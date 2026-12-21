import operation from "../../_operations/containers/snapshots/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/containers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 containers snapshots delete <snapshot-id>\n\nDeletes a snapshot and its data from the managed registry it was saved in. Some snapshots can't be deleted while other snapshots are built on them, and no snapshot can be deleted while a container lazy loads it. A large snapshot may take longer than one request to delete. The request then answers 202 and the deletion continues on its own; repeating the request reports its progress and can speed it up. A 404 after a 202 means the deletion finished."
			)
			.positional("snapshot-id", {
				type: "string",
				description: "The ID of a snapshot.",
				demandOption: true,
			}),
		{
			jurisdiction: {
				type: "string",
				description:
					"The jurisdiction of the managed registry that holds the snapshot. Without it, the snapshot is deleted from the default managed registry.",
				choices: ["eu", "fedramp", "us"],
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "delete <snapshot-id>",
	describe: "Delete a snapshot",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers snapshots delete",
				classification: {
					safeFlags: ["jurisdiction", "dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					jurisdiction: argv["jurisdiction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf containers snapshots delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/containers/snapshots/${argv["snapshot-id"] == null ? "<snapshot-id>" : encodeURIComponent(String(argv["snapshot-id"]))}`,
						pathParams: { "snapshot-id": String(argv["snapshot-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation permanently deletes the snapshot and its data. It can't be undone.`,
					}))
				) {
					return;
				}

				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						account_id: accountId,
						snapshot_id: argv["snapshot-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
