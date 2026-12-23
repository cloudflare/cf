import operation from "../../../../_operations/user/load-balancers/pools/health/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 user load-balancers pools health get <pool-id>\n\nFetch the latest pool health status for a single pool."
			)
			.positional("pool-id", {
				type: "string",
				description: "Pool ID",
				demandOption: true,
			}),
		{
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
	command: "get <pool-id>",
	describe: "Pool Health Details",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user load-balancers pools health get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf user load-balancers pools health get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "pool-id": String(argv["pool-id"] ?? "") },
						request: client.prepare(operation, { pool_id: argv["pool-id"] }),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { pool_id: argv["pool-id"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
