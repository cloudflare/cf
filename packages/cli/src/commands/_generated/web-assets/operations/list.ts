import operation from "../../_operations/web-assets/operations/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/web-assets.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 web-assets operations list\n\nLists web and API operations tracked for the zone, including each operation's method, path, and feature configuration."
		),
		{
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Maximum number of results per page.",
				defaultDescription: "20",
			},
			order: {
				type: "string",
				description:
					"Field to order by. When requesting a feature, the feature keys are available for ordering as well, e.g., `thresholds.suggested_threshold`.",
				choices: ["method", "host", "endpoint", "thresholds.$key"],
			},
			direction: {
				type: "string",
				description: "Direction to order results.",
				choices: ["asc", "desc"],
			},
			host: {
				type: "string",
				array: true,
				description: "Filter results to only include the specified hosts.",
			},
			method: {
				type: "string",
				array: true,
				description:
					"Filter results to only include the specified HTTP methods.",
			},
			endpoint: {
				type: "string",
				description:
					"Filter results to only include endpoints containing this pattern.",
			},
			feature: {
				type: "string",
				array: true,
				description:
					"Add feature(s) to the results. The feature name that is given here corresponds to the resulting feature object. Have a look at the top-level object description for more details on the specific meaning.",
				choices: [
					"thresholds",
					"parameter_schemas",
					"schema_info",
					"confidence_intervals",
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
		.coerce("feature", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List web and API operations",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "web-assets operations list",
				classification: {
					safeFlags: ["order", "direction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
					host: argv["host"],
					method: argv["method"],
					endpoint: argv["endpoint"],
					feature: argv["feature"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf web-assets operations list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/api_gateway/operations`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { zone_id: zoneId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
