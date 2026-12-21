import operation from "../../_operations/abuse-reports/mitigations/list.js";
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
			"$0 abuse-reports mitigations list\n\nList mitigations done to remediate the abuse report."
		),
		{
			"report-id": {
				type: "string",
				description: "Abuse Report ID",
				demandOption: true,
			},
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
				description: "A property to sort by, followed by the order",
				choices: [
					"type,asc",
					"type,desc",
					"effective_date,asc",
					"effective_date,desc",
					"status,asc",
					"status,desc",
					"entity_type,asc",
					"entity_type,desc",
				],
			},
			type: {
				type: "string",
				description:
					"Filter by the type of mitigation. This filter parameter can be specified multiple times to include multiple types of mitigations in the result set.",
			},
			"effective-before": {
				type: "string",
				description:
					"Returns mitigations that were dispatched before the given date",
			},
			"effective-after": {
				type: "string",
				description:
					"Returns mitigation that were dispatched after the given date",
			},
			status: {
				type: "string",
				description: "Filter by the status of the mitigation.",
				choices: ["pending", "active", "in_review", "cancelled", "removed"],
			},
			"entity-type": {
				type: "string",
				description: "Filter by the type of entity the mitigation impacts.",
				choices: [
					"url_pattern",
					"account",
					"zone",
					"domain",
					"workers_script",
					"custom_expression",
					"r2_bucket",
					"r2_object",
				],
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
	describe: "List abuse report mitigations",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "abuse-reports mitigations list",
				classification: {
					safeFlags: ["sort", "status", "entity-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					sort: argv["sort"],
					type: argv["type"],
					effective_before: argv["effective-before"],
					effective_after: argv["effective-after"],
					status: argv["status"],
					entity_type: argv["entity-type"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf abuse-reports mitigations list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/abuse-reports/${argv["report-id"] == null ? "<report-id>" : encodeURIComponent(String(argv["report-id"]))}/mitigations`,
						pathParams: { "report-id": String(argv["report-id"] ?? "") },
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
						report_id: argv["report-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
