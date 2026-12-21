import operation from "../../_operations/workflows/instances/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/workflows.ts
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
			"$0 workflows instances list\n\nLists all instances of a workflow with their execution status."
		),
		{
			"workflow-name": {
				type: "string",
				description: "Workflow name",
				demandOption: true,
			},
			page: {
				type: "number",
				description: "Deprecated: use `cursor` for pagination instead.",
				deprecated: true,
			},
			"per-page": {
				type: "number",
				description: "Per page",
				defaultDescription: "50",
			},
			cursor: {
				type: "string",
				description:
					"Opaque token for cursor-based pagination. Mutually exclusive with `page`.",
			},
			direction: {
				type: "string",
				description: "Defines the direction for cursor-based pagination.",
				choices: ["asc", "desc"],
			},
			status: {
				type: "string",
				description: "Status",
				choices: [
					"queued",
					"running",
					"paused",
					"errored",
					"terminated",
					"complete",
					"waitingForPause",
					"waiting",
					"rollingBack",
				],
			},
			start: {
				type: "string",
				description: "Accepts ISO 8601 with no timezone offsets and in UTC.",
			},
			end: {
				type: "string",
				description: "Accepts ISO 8601 with no timezone offsets and in UTC.",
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
	describe: "List of workflow instances",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "workflows instances list",
				classification: {
					safeFlags: ["direction", "status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					cursor: argv["cursor"],
					direction: argv["direction"],
					status: argv["status"],
					date_start: argv["start"],
					date_end: argv["end"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf workflows instances list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workflows/${argv["workflow-name"] == null ? "<workflow-name>" : encodeURIComponent(String(argv["workflow-name"]))}/instances`,
						pathParams: {
							"workflow-name": String(argv["workflow-name"] ?? ""),
						},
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
						workflow_name: argv["workflow-name"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
