import operation from "../../../../../_operations/realtime/kit/analytics/livestreams/daily/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/realtime.ts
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
			"$0 realtime kit analytics livestreams daily get <app-id>\n\nReturns day-wise livestream analytics for the specified time range."
		)
		.positional("app-id", {
			type: "string",
			description: "The app identifier tag.",
			demandOption: true,
		})
		.option("start-time", {
			type: "number",
			description:
				"Specify the start time as a Unix timestamp in seconds to access the livestream analytics.",
		})
		.coerce("start-time", finiteNumber("--start-time"))
		.option("end-time", {
			type: "number",
			description:
				"Specify the end time as a Unix timestamp in seconds to access the livestream analytics.",
		})
		.coerce("end-time", finiteNumber("--end-time"))
		.option("filters", {
			type: "string",
			description: "Optional filters for livestream analytics.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <app-id>",
	describe: "Fetch day-wise analytics data for your livestreams",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit analytics livestreams daily get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					start_time: argv["start-time"],
					end_time: argv["end-time"],
					filters: argv["filters"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ account_id: accountId, app_id: argv["app-id"], ...queryParams },
						{
							command: "cf realtime kit analytics livestreams daily get",
							path: "/accounts/{account_id}/realtime/kit/{app_id}/analytics/livestreams/daywise",
							pathParams: { app_id: "app-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						app_id: argv["app-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
