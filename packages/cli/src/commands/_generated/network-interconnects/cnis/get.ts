import operation from "../../_operations/network-interconnects/cnis/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/network-interconnects.ts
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
				"$0 network-interconnects cnis get <cni>\n\nRetrieves configuration details for a specific Cloud Network Interconnect (CNI), including connection status and parameters."
			)
			.positional("cni", {
				type: "string",
				description: "CNI ID to retrieve information about",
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
	command: "get <cni>",
	describe: "Get information about a CNI object",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "network-interconnects cnis get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf network-interconnects cnis get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { cni: String(argv["cni"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							cni: argv["cni"],
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, cni: argv["cni"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
