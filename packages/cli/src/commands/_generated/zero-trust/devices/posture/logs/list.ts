import operation from "../../../../_operations/zero-trust/devices/posture/logs/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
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
		yargs.usage(
			"$0 zero-trust devices posture logs list\n\nLists posture check results reported by an account's devices, newest first."
		),
		{
			since: {
				type: "string",
				description: "Start of the time range, in RFC 3339 format.",
				demandOption: true,
			},
			until: {
				type: "string",
				description: "End of the time range, in RFC 3339 format.",
				demandOption: true,
			},
			"device-id": {
				type: "string",
				description: "Filter by device ID or registration ID.",
			},
			"rule-id": { type: "string", description: "Filter by posture rule ID." },
			os: {
				type: "string",
				array: true,
				description:
					"Filter by device operating system, e.g. `windows`, `mac`, `linux`, `android`, `ios` or `chromeos`. Repeat to match any of several.",
			},
			result: {
				type: "boolean",
				description:
					"Filter by rule evaluation result. `true` returns passed evaluation, `false` failed evaluation.",
			},
			page: {
				type: "number",
				description: "The page number of the response.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description:
					"The maximum number of posture logs to return in a single response.",
				defaultDescription: "25",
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
	command: "list",
	describe: "List posture logs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust devices posture logs list",
				classification: {
					safeFlags: ["result", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					since: argv["since"],
					until: argv["until"],
					device_id: argv["device-id"],
					rule_id: argv["rule-id"],
					os: argv["os"],
					result: argv["result"],
					page: argv["page"],
					per_page: argv["per-page"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust devices posture logs list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/devices/logs/posture`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
