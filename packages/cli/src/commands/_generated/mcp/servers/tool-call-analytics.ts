import operation from "../../_operations/mcp/servers/tool-call-analytics.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * tool-call-analytics command
 * @generated from apis/overlays/mcp.ts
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
			"$0 mcp servers tool-call-analytics <server-id>\n\nReturns daily or monthly tool-call counts for a server."
		)
		.positional("server-id", {
			type: "string",
			description: "Server ID",
			demandOption: true,
		})
		.option("granularity", {
			type: "string",
			description: "Granularity",
			choices: ["daily", "monthly"],
		})
		.option("aggregate", {
			type: "string",
			description: "Aggregate",
			choices: ["true", "false"],
		})
		.option("tz", { type: "string", description: "Tz" })
		.option("days", {
			type: "number",
			description:
				"Daily trailing-window size; defaults to 7 and is ignored for monthly",
		})
		.coerce("days", finiteNumber("--days"))
		.option("response-status", {
			type: "string",
			description: "Response status to count; 'all' counts every status",
			choices: ["success", "error", "cached", "all"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "tool-call-analytics <server-id>",
	describe: "Per-server MCP tool-call timeseries",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "mcp servers tool-call-analytics",
				classification: {
					safeFlags: ["granularity", "aggregate", "response-status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					granularity: argv["granularity"],
					aggregate: argv["aggregate"],
					tz: argv["tz"],
					days: argv["days"],
					response_status: argv["response-status"],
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
							server_id: argv["server-id"],
							...queryParams,
						},
						{
							command: "cf mcp servers tool-call-analytics",
							path: "/accounts/{account_id}/access/ai-controls/mcp/analytics/servers/{server_id}/tool-calls/timeseries",
							pathParams: { server_id: "server-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						server_id: argv["server-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
