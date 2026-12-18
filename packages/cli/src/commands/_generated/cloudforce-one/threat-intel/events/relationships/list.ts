import operation from "../../../../_operations/cloudforce-one/threat-intel/events/relationships/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/cloudforce-one.ts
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
			"$0 cloudforce-one threat-intel events relationships list\n\nLists events related to an event by following its relationships. `datasetId` is required. Use `direction`, `maxDepth`, and `relationshipTypes` to control which relationships are followed."
		)
		.option("event-id", {
			type: "string",
			description: "Event UUID.",
			demandOption: true,
		})
		.option("direction", {
			type: "string",
			description:
				"The direction to traverse the graph. Defaults to 'both' to search all.",
			choices: ["ancestors", "descendants", "both"],
		})
		.option("max-depth", {
			type: "number",
			description: "The maximum depth to traverse. Defaults to 5.",
		})
		.coerce("max-depth", finiteNumber("--max-depth"))
		.option("relationship-types", {
			type: "string",
			description: "An optional array of relationship types to filter by.",
		})
		.option("indicator-type-ids", {
			type: "string",
			array: true,
			description:
				"An optional array of indicator type IDs to filter the results by.",
		})
		.option("dataset-id", {
			type: "string",
			description: "The dataset ID to search within.",
			demandOption: true,
		})
		.option("include-parent", {
			type: "boolean",
			description:
				"Whether to include the starting event in the results. Defaults to true.",
		})
		.option("page", { type: "number", description: "Page" })
		.coerce("page", finiteNumber("--page"))
		.option("page-size", { type: "number", description: "PageSize" })
		.coerce("page-size", finiteNumber("--page-size"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List related events",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events relationships list",
				classification: {
					safeFlags: ["direction", "include-parent", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					direction: argv["direction"],
					maxDepth: argv["max-depth"],
					relationshipTypes: argv["relationship-types"],
					indicatorTypeIds: argv["indicator-type-ids"],
					datasetId: argv["dataset-id"],
					includeParent: argv["include-parent"],
					page: argv["page"],
					pageSize: argv["page-size"],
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
							event_id: argv["event-id"],
							...queryParams,
						},
						{
							command:
								"cf cloudforce-one threat-intel events relationships list",
							path: "/accounts/{account_id}/cloudforce-one/events/by-id/{event_id}/relationships",
							pathParams: { event_id: "event-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						event_id: argv["event-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
