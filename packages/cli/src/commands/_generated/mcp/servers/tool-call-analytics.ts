import operation from "../../_operations/mcp/servers/tool-call-analytics.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * tool-call-analytics command
 * @generated from apis/overlays/mcp.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 mcp servers tool-call-analytics <server-id>\n\nReturns daily or monthly tool-call counts for a server."
			)
			.positional("server-id", {
				type: "string",
				description: "Server ID",
				demandOption: true,
			}),
		{
			granularity: {
				type: "string",
				description: "Granularity",
				choices: ["daily", "monthly"],
				defaultDescription: '"daily"',
			},
			aggregate: {
				type: "string",
				description: "Aggregate",
				choices: ["true", "false"],
				defaultDescription: '"false"',
			},
			tz: { type: "string", description: "Tz", defaultDescription: '"utc"' },
			days: {
				type: "number",
				description:
					"Daily trailing-window size; defaults to 7 and is ignored for monthly",
			},
			"response-status": {
				type: "string",
				description: "Response status to count; 'all' counts every status",
				choices: ["success", "error", "cached", "all"],
				defaultDescription: '"success"',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("days", finiteNumber("--days"));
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
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf mcp servers tool-call-analytics",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/ai-controls/mcp/analytics/servers/${argv["server-id"] == null ? "<server-id>" : encodeURIComponent(String(argv["server-id"]))}/tool-calls/timeseries`,
						pathParams: { "server-id": String(argv["server-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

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
