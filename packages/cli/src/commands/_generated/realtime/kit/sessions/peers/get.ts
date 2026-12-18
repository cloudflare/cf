import operation from "../../../../_operations/realtime/kit/sessions/peers/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/realtime.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 realtime kit sessions peers get <peer-id>\n\nReturns participant details for the given peer ID along with call statistics."
		)
		.positional("peer-id", {
			type: "string",
			description: "ID of the peer",
			demandOption: true,
		})
		.option("app-id", {
			type: "string",
			description: "The app identifier tag.",
			demandOption: true,
		})
		.option("filters", {
			type: "string",
			description: "Filter to apply to the peer report.",
			choices: [
				"device_info",
				"ip_information",
				"precall_network_information",
				"events",
				"quality_stats",
			],
		})
		.option("include-peer-events", {
			type: "boolean",
			description:
				"if true, response includes all the peer events of participant.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <peer-id>",
	describe: "Fetch details of peer",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit sessions peers get",
				classification: {
					safeFlags: ["filters", "include-peer-events", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					filters: argv["filters"],
					include_peer_events: argv["include-peer-events"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							app_id: argv["app-id"],
							peer_id: argv["peer-id"],
							...queryParams,
						},
						{
							command: "cf realtime kit sessions peers get",
							path: "/accounts/{account_id}/realtime/kit/{app_id}/sessions/peer-report/{peer_id}",
							pathParams: { app_id: "app-id", peer_id: "peer-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						app_id: argv["app-id"],
						peer_id: argv["peer-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
