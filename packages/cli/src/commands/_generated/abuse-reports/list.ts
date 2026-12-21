import operation from "../_operations/abuse-reports/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/abuse-reports.ts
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
			"$0 abuse-reports list\n\nList abuse reports made against domains or other content associated with the account. To list reports that the account submitted, use the submitted abuse reports endpoint instead."
		),
		{
			page: {
				type: "number",
				description: "Where in pagination to start listing abuse reports",
			},
			"per-page": {
				type: "number",
				description: "How many abuse reports per page to list",
			},
			sort: {
				type: "string",
				description:
					"A property to sort by, followed by the order (id, cdate, domain, type, status)",
			},
			search: {
				type: "string",
				description:
					"Free-text search. Returns reports whose report ID starts with the term or whose domain contains the term, both case-insensitively. Surrounding whitespace is ignored, and an empty value is treated as absent. Combined with the other filters using AND.",
			},
			domain: {
				type: "string",
				description: "Filter by domain name related to the abuse report",
			},
			"created-before": {
				type: "string",
				description: "Returns reports created before the specified date",
			},
			"created-after": {
				type: "string",
				description: "Returns reports created after the specified date",
			},
			status: {
				type: "string",
				description: "Filter by the status of the report.",
				choices: ["accepted", "in_review"],
			},
			type: {
				type: "string",
				description: "Filter by the type of the report.",
				choices: [
					"PHISH",
					"GEN",
					"THREAT",
					"DMCA",
					"EMER",
					"TM",
					"REG_WHO",
					"NCSEI",
					"NETWORK",
				],
			},
			"mitigation-status": {
				type: "string",
				description:
					"Filter reports that have any mitigations in the given status.",
				choices: ["pending", "active", "in_review", "cancelled", "removed"],
			},
			"pending-notice": {
				type: "boolean",
				description:
					"Also include reports in an open Notice and Takedown notice period. Combined with mitigation_status using OR, e.g. ?mitigation_status=active&pending_notice=true.",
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
	describe: "List abuse reports against the account",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "abuse-reports list",
				classification: {
					safeFlags: [
						"status",
						"type",
						"mitigation-status",
						"pending-notice",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					sort: argv["sort"],
					search: argv["search"],
					domain: argv["domain"],
					created_before: argv["created-before"],
					created_after: argv["created-after"],
					status: argv["status"],
					type: argv["type"],
					mitigation_status: argv["mitigation-status"],
					pending_notice: argv["pending-notice"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf abuse-reports list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/abuse-reports`,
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
