import operation from "../_operations/abuse-reports/list-submitted.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list-submitted command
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
			"$0 abuse-reports list-submitted\n\nList abuse reports submitted by the account."
		),
		{
			page: {
				type: "number",
				description: "Page of submitted reports to return.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of submitted reports per page.",
				defaultDescription: "100",
			},
			sort: {
				type: "string",
				description:
					"A property and direction to sort by (id, cdate, domain, type, status).",
			},
			id: { type: "string", description: "Filter by report code." },
			domain: {
				type: "string",
				array: true,
				description:
					"Filter by reported domain. This parameter can be specified multiple times.",
			},
			"created-before": {
				type: "string",
				description: "Return reports submitted before this time.",
			},
			"created-after": {
				type: "string",
				description: "Return reports submitted after this time.",
			},
			status: {
				type: "string",
				array: true,
				description:
					"Filter by submitter-facing status. This parameter can be specified multiple times.",
				choices: ["submitted", "accepted", "denied"],
			},
			type: {
				type: "string",
				array: true,
				description:
					"Filter by report type. This parameter can be specified multiple times.",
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
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"))
		.coerce("status", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list-submitted",
	describe: "List submitted abuse reports",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "abuse-reports list-submitted",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					sort: argv["sort"],
					id: argv["id"],
					domain: argv["domain"],
					created_before: argv["created-before"],
					created_after: argv["created-after"],
					status: argv["status"],
					type: argv["type"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf abuse-reports list-submitted",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/abuse-reports/submitted`,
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
