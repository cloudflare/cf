import operation from "../../../../_operations/cloudforce-one/threat-intel/tags/relationships/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one threat-intel tags relationships edit <rel-uuid>\n\nUpdates the given fields of a tag relationship and leaves the other fields unchanged. `datasetId` is required."
		)
		.positional("rel-uuid", {
			type: "string",
			description: "Relationship UUID.",
			demandOption: true,
		})
		.option("tag-uuid", {
			type: "string",
			description: "Tag UUID.",
			demandOption: true,
		})
		.option("dataset-id", {
			type: "string",
			description: "Dataset UUID containing the relationship.",
			demandOption: true,
		})
		.option("confidence", {
			type: "number",
			description: "Updated confidence. null clears it.",
		})
		.coerce("confidence", finiteNumber("--confidence"))
		.option("metadata", {
			type: "string",
			description:
				'Updated metadata. null clears it. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("type", {
			type: "string",
			description: "Updated relationship type.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <rel-uuid>",
	describe: "Update a tag relationship",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel tags relationships edit",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					datasetId: argv["dataset-id"],
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const qs = new URLSearchParams(
						Object.entries(queryParams)
							.filter(([, v]) => v !== undefined)
							.map(([k, v]) => [k, String(v)])
					).toString();
					if (argv.dryRun) {
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								tag_uuid: argv["tag-uuid"],
								rel_uuid: argv["rel-uuid"],
								...queryParams,
							},
							{
								command:
									"cf cloudforce-one threat-intel tags relationships edit",
								path: "/accounts/{account_id}/cloudforce-one/events/tags/{tag_uuid}/relationships/{rel_uuid}",
								pathParams: { tag_uuid: "tag-uuid", rel_uuid: "rel-uuid" },
								query: true,
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							tag_uuid: argv["tag-uuid"],
							rel_uuid: argv["rel-uuid"],
							...queryParams,
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						confidence: argv["confidence"],
						metadata: parseJsonMap(argv["metadata"], "metadata"),
						type: argv["type"],
					},
					[["metadata"]]
				);
				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							tag_uuid: argv["tag-uuid"],
							rel_uuid: argv["rel-uuid"],
							...queryParams,
						},
						{
							command: "cf cloudforce-one threat-intel tags relationships edit",
							path: "/accounts/{account_id}/cloudforce-one/events/tags/{tag_uuid}/relationships/{rel_uuid}",
							pathParams: { tag_uuid: "tag-uuid", rel_uuid: "rel-uuid" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						tag_uuid: argv["tag-uuid"],
						rel_uuid: argv["rel-uuid"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
