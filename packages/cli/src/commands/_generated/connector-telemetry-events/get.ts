import operation from "../_operations/connector-telemetry-events/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/connector-telemetry-events.ts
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
				"$0 connector-telemetry-events get <event-n>\n\nGets Magic WAN Connector Telemetry Event"
			)
			.positional("event-n", {
				type: "string",
				description: "Event n",
				demandOption: true,
			}),
		{
			"connector-id": {
				type: "string",
				description: "Connector ID",
				demandOption: true,
			},
			"event-t": { type: "string", description: "Event t", demandOption: true },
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
	command: "get <event-n>",
	describe: "Get Event",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "connector-telemetry-events get",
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
						command: "cf connector-telemetry-events get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							"connector-id": String(argv["connector-id"] ?? ""),
							"event-t": String(argv["event-t"] ?? ""),
							"event-n": String(argv["event-n"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							connector_id: argv["connector-id"],
							event_t: argv["event-t"],
							event_n: argv["event-n"],
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						connector_id: argv["connector-id"],
						event_t: argv["event-t"],
						event_n: argv["event-n"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
