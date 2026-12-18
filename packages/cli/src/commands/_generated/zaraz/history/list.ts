import operation from "../../_operations/zaraz/history/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/zaraz.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zaraz history list\n\nLists a history of published Zaraz configuration records for a zone."
		)
		.option("offset", {
			type: "number",
			description:
				"Ordinal number to start listing the results with. Default value is 0.",
		})
		.coerce("offset", finiteNumber("--offset"))
		.option("limit", {
			type: "number",
			description: "Maximum amount of results to list. Default value is 10.",
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("sort-field", {
			type: "string",
			description: "The field to sort by. Default is updated_at.",
			choices: ["id", "user_id", "description", "created_at", "updated_at"],
		})
		.option("sort-order", {
			type: "string",
			description: "Sorting order. Default is DESC.",
			choices: ["DESC", "ASC"],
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
	describe: "List Zaraz historical configuration records",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zaraz history list",
				classification: {
					safeFlags: ["sort-field", "sort-order", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					offset: argv["offset"],
					limit: argv["limit"],
					sortField: argv["sort-field"],
					sortOrder: argv["sort-order"],
				};
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ zone_id: zoneId, ...queryParams },
						{
							command: "cf zaraz history list",
							path: "/zones/{zone_id}/settings/zaraz/history",
							pathParams: { zone_id: "zone-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { zone_id: zoneId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
