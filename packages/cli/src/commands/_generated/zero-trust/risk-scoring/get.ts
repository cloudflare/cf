import operation from "../../_operations/zero-trust/risk-scoring/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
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
				"$0 zero-trust risk-scoring get <user-id>\n\nGets the highest recorded risk level after the user's last reset, the reset time, and the user's event history. History can include events before the reset, up to 180 days ago. Returns 404 when the request reaches a server outside of the configured region of the account."
			)
			.positional("user-id", {
				type: "string",
				description: "User ID (UUID v4).",
				demandOption: true,
			}),
		{
			"timestamp-between": {
				type: "string",
				description:
					"Time range as <start_seconds>:<end_seconds> in Unix epoch seconds. The start must be before\nthe end.",
			},
			"time-zone": {
				type: "string",
				description:
					"IANA time zone name. The server validates the value. The value does not change the response.",
			},
			page: {
				type: "number",
				description: "Page number, starting at 1.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description:
					"Number of results per page. The server uses 100 for a larger value.",
				defaultDescription: "25",
			},
			"order-by": {
				type: "string",
				description: "Field to sort the events by.",
				choices: ["timestamp", "risk_level"],
				defaultDescription: '"timestamp"',
			},
			direction: {
				type: "string",
				description: "Sort direction.",
				choices: ["asc", "desc"],
				defaultDescription: '"desc"',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <user-id>",
	describe: "Get risk event/score information for a specific user",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust risk-scoring get",
				classification: {
					safeFlags: ["order-by", "direction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					"timestamp.between": argv["timestamp-between"],
					time_zone: argv["time-zone"],
					page: argv["page"],
					per_page: argv["per-page"],
					order_by: argv["order-by"],
					direction: argv["direction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust risk-scoring get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/zt_risk_scoring/${argv["user-id"] == null ? "<user-id>" : encodeURIComponent(String(argv["user-id"]))}`,
						pathParams: { "user-id": String(argv["user-id"] ?? "") },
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
						user_id: argv["user-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
