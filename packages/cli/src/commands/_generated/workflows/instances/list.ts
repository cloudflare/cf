import operation from "../../_operations/workflows/instances/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/workflows.ts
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
			"$0 workflows instances list\n\nLists all instances of a workflow with their execution status."
		)
		.option("workflow-name", {
			type: "string",
			description: "Workflow name",
			demandOption: true,
		})
		.option("page", {
			type: "number",
			description: "Deprecated: use `cursor` for pagination instead.",
			deprecated: true,
		})
		.coerce("page", finiteNumber("--page"))
		.option("per-page", { type: "number", description: "Per page" })
		.coerce("per-page", finiteNumber("--per-page"))
		.option("cursor", {
			type: "string",
			description:
				"Opaque token for cursor-based pagination. Mutually exclusive with `page`.",
		})
		.option("direction", {
			type: "string",
			description: "Defines the direction for cursor-based pagination.",
			choices: ["asc", "desc"],
		})
		.option("status", {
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
		})
		.option("start", {
			type: "string",
			description: "Accepts ISO 8601 with no timezone offsets and in UTC.",
		})
		.option("end", {
			type: "string",
			description: "Accepts ISO 8601 with no timezone offsets and in UTC.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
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
							workflow_name: argv["workflow-name"],
							...queryParams,
						},
						{
							command: "cf workflows instances list",
							path: "/accounts/{account_id}/workflows/{workflow_name}/instances",
							pathParams: { workflow_name: "workflow-name" },
							query: true,
						}
					);
					return;
				}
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
