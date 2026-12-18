import operation from "../../../_operations/basin-catalog/namespaces/tables/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/basin-catalog.ts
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
			"$0 basin-catalog namespaces tables list\n\nReturns a list of tables in the specified namespace within a Basin Catalog. Supports pagination for efficient traversal of large table collections."
		)
		.option("bucket-name", {
			type: "string",
			description: "Specifies the R2 bucket name.",
			demandOption: true,
		})
		.option("namespace", {
			type: "string",
			description:
				'The namespace identifier.\nFor nested namespaces, use %1F as separator (e.g., "bronze%1Fanalytics").',
			demandOption: true,
		})
		.option("page-token", {
			type: "string",
			description:
				"Opaque pagination token from a previous response.\nUse this to fetch the next page of results.",
		})
		.option("page-size", {
			type: "number",
			description:
				"Maximum number of tables to return per page.\nDefaults to 100, maximum 1000.",
		})
		.coerce("page-size", finiteNumber("--page-size"))
		.option("return-uuids", {
			type: "boolean",
			description:
				"Whether to include table UUIDs in the response.\nSet to true to receive the table_uuids array.",
		})
		.option("return-details", {
			type: "boolean",
			description:
				"Whether to include additional metadata (timestamps, locations).\nWhen true, response includes created_at, updated_at, metadata_locations, and locations arrays.",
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
	describe: "List tables in namespace",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "basin-catalog namespaces tables list",
				classification: {
					safeFlags: ["return-uuids", "return-details", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page_token: argv["page-token"],
					page_size: argv["page-size"],
					return_uuids: argv["return-uuids"],
					return_details: argv["return-details"],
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
							bucket_name: argv["bucket-name"],
							namespace: argv["namespace"],
							...queryParams,
						},
						{
							command: "cf basin-catalog namespaces tables list",
							path: "/accounts/{account_id}/basin-catalog/{bucket_name}/namespaces/{namespace}/tables",
							pathParams: {
								bucket_name: "bucket-name",
								namespace: "namespace",
							},
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						bucket_name: argv["bucket-name"],
						namespace: argv["namespace"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
