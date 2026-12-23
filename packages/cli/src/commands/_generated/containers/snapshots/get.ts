import operation from "../../_operations/containers/snapshots/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/containers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 containers snapshots get <snapshot-id>\n\nReturns a snapshot from the managed registry it was saved in."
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
					"The jurisdiction of the managed registry that holds the snapshot. Without it, the default managed registry is read.",
				choices: ["eu", "fedramp", "us"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <snapshot-id>",
	describe: "Get a snapshot",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers snapshots get",
				classification: {
					safeFlags: ["jurisdiction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					jurisdiction: argv["jurisdiction"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf containers snapshots get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "snapshot-id": String(argv["snapshot-id"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							snapshot_id: argv["snapshot-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						snapshot_id: argv["snapshot-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
