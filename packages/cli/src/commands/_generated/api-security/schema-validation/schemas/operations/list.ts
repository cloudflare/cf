import operation from "../../../../_operations/api-security/schema-validation/schemas/operations/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/api-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 api-security schema-validation schemas operations list\n\nRetrieves all operations from the schema. Operations that already exist in API Shield Endpoint Management will be returned as full operations."
		)
		.option("schema-id", {
			type: "string",
			description: "The unique identifier of the schema",
			demandOption: true,
		})
		.option("feature", {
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
		})
		.coerce("feature", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.option("host", {
			type: "string",
			array: true,
			description: "Filter results to only include the specified hosts.",
		})
		.option("method", {
			type: "string",
			array: true,
			description: "Filter results to only include the specified HTTP methods.",
		})
		.option("endpoint", {
			type: "string",
			description:
				"Filter results to only include endpoints containing this pattern.",
		})
		.option("page", {
			type: "number",
			description: "Page number of paginated results.",
			defaultDescription: "1",
		})
		.coerce("page", finiteNumber("--page"))
		.option("per-page", {
			type: "number",
			description: "Maximum number of results per page.",
			defaultDescription: "20",
		})
		.coerce("per-page", finiteNumber("--per-page"))
		.option("operation-status", {
			type: "string",
			description:
				"Filter results by whether operations exist in Web Asset Management or not. `new` will just return operations from the schema that do not exist otherwise. `existing` will just return operations from the schema that already exist.",
			choices: ["new", "existing"],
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
	describe: "Retrieve all operations from the schema",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "api-security schema-validation schemas operations list",
				classification: {
					safeFlags: ["operation-status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					feature: argv["feature"],
					host: argv["host"],
					method: argv["method"],
					endpoint: argv["endpoint"],
					page: argv["page"],
					per_page: argv["per-page"],
					operation_status: argv["operation-status"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command:
							"cf api-security schema-validation schemas operations list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/schema_validation/schemas/${argv["schema-id"] == null ? "<schema-id>" : encodeURIComponent(String(argv["schema-id"]))}/operations`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"schema-id": String(argv["schema-id"] ?? ""),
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
					client.send(operation, {
						zone_id: zoneId,
						schema_id: argv["schema-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
