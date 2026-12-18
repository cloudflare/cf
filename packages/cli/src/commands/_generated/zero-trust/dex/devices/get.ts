import operation from "../../../_operations/zero-trust/dex/devices/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust dex devices get <device-id>\n\nGet the latest status of a device given device_id from the device_state table."
		)
		.positional("device-id", {
			type: "string",
			description: "Device-specific ID, given as UUID.",
			demandOption: true,
		})
		.option("since-minutes", {
			type: "number",
			description: "Number of minutes before current time.",
			demandOption: true,
		})
		.coerce("since-minutes", finiteNumber("--since-minutes"))
		.option("time-now", {
			type: "string",
			description: "Current time in ISO format.",
			deprecated: true,
		})
		.option("colo", {
			type: "string",
			description: "List of data centers to filter results.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <device-id>",
	describe: "Get the latest status of a device.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex devices get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					since_minutes: argv["since-minutes"],
					time_now: argv["time-now"],
					colo: argv["colo"],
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
							device_id: argv["device-id"],
							...queryParams,
						},
						{
							command: "cf zero-trust dex devices get",
							path: "/accounts/{account_id}/dex/devices/{device_id}/fleet-status/live",
							pathParams: { device_id: "device-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						device_id: argv["device-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
