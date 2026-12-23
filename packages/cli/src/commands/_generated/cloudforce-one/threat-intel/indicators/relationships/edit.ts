import operation from "../../../../_operations/cloudforce-one/threat-intel/indicators/relationships/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cloudforce-one threat-intel indicators relationships edit <rel-uuid>\n\nUpdates the given fields of an indicator relationship and leaves the other fields unchanged."
			)
			.positional("rel-uuid", {
				type: "string",
				description: "Relationship UUID.",
				demandOption: true,
			}),
		{
			"dataset-id": {
				type: "string",
				description: "Dataset UUID.",
				demandOption: true,
			},
			"indicator-id": {
				type: "string",
				description: "Indicator UUID.",
				demandOption: true,
			},
			confidence: {
				type: "number",
				description: "Updated confidence. null clears it.",
			},
			metadata: {
				type: "string",
				description:
					'Updated metadata. null clears it. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			type: { type: "string", description: "Updated relationship type." },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	).coerce("confidence", finiteNumber("--confidence"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <rel-uuid>",
	describe: "Update an indicator relationship",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel indicators relationships edit",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command:
								"cf cloudforce-one threat-intel indicators relationships edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"dataset-id": String(argv["dataset-id"] ?? ""),
								"indicator-id": String(argv["indicator-id"] ?? ""),
								"rel-uuid": String(argv["rel-uuid"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								dataset_id: argv["dataset-id"],
								indicator_id: argv["indicator-id"],
								rel_uuid: argv["rel-uuid"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							dataset_id: argv["dataset-id"],
							indicator_id: argv["indicator-id"],
							rel_uuid: argv["rel-uuid"],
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
				if (argv.dryRun) {
					await formatDryRun({
						command:
							"cf cloudforce-one threat-intel indicators relationships edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"dataset-id": String(argv["dataset-id"] ?? ""),
							"indicator-id": String(argv["indicator-id"] ?? ""),
							"rel-uuid": String(argv["rel-uuid"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							dataset_id: argv["dataset-id"],
							indicator_id: argv["indicator-id"],
							rel_uuid: argv["rel-uuid"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						dataset_id: argv["dataset-id"],
						indicator_id: argv["indicator-id"],
						rel_uuid: argv["rel-uuid"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
