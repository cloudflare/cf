import operation from "../../_operations/email-security/block-senders/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/email-security.ts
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
			"$0 email-security block-senders list\n\nReturns a paginated list of blocked email sender patterns. These patterns prevent emails from matching senders from being delivered. Supports filtering by pattern type and searching across patterns."
		),
		{
			page: {
				type: "number",
				description: "Current page within paginated list of results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "The number of results per page. Maximum value is 1000.",
				defaultDescription: "20",
			},
			search: {
				type: "string",
				description: "Search term for filtering records. Behavior may change.",
			},
			order: {
				type: "string",
				description: "Field to sort by.",
				choices: ["pattern", "created_at"],
			},
			direction: {
				type: "string",
				description: "The sorting direction.",
				choices: ["asc", "desc"],
			},
			"pattern-type": {
				type: "string",
				description: "Filter by pattern type.",
				choices: ["EMAIL", "DOMAIN", "IP", "UNKNOWN"],
			},
			pattern: { type: "string", description: "Filter by pattern value." },
			expired: {
				type: "boolean",
				description:
					"Filter to return only expired patterns (`true`) or only patterns that still apply (`false`). Omit to return both.",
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
	describe: "List blocked email senders",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security block-senders list",
				classification: {
					safeFlags: [
						"order",
						"direction",
						"pattern-type",
						"expired",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					search: argv["search"],
					order: argv["order"],
					direction: argv["direction"],
					pattern_type: argv["pattern-type"],
					pattern: argv["pattern"],
					expired: argv["expired"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-security block-senders list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email-security/settings/block_senders`,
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
