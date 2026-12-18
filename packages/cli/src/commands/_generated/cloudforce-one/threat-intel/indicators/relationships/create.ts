import operation from "../../../../_operations/cloudforce-one/threat-intel/indicators/relationships/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one threat-intel indicators relationships create <indicator-id>\n\nCreates a relationship from an indicator to an event or tag (`targetType`). Relationships between two indicators are not supported."
		)
		.positional("indicator-id", {
			type: "string",
			description: "Indicator UUID.",
			demandOption: true,
		})
		.option("dataset-id", {
			type: "string",
			description: "Dataset UUID.",
			demandOption: true,
		})
		.option("confidence", {
			type: "number",
			description: "Confidence score 0–100.",
		})
		.coerce("confidence", finiteNumber("--confidence"))
		.option("metadata", {
			type: "string",
			description:
				'Arbitrary JSON metadata. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("target-id", {
			type: "string",
			description: "UUID of the target entity.",
		})
		.option("target-type", {
			type: "string",
			description:
				'Target type. "indicator" is not allowed (indicator↔indicator relationships are not supported).',
			choices: ["event", "tag"],
		})
		.option("type", { type: "string", description: "Relationship type." })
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
	command: "create <indicator-id>",
	describe: "Create an indicator relationship",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel indicators relationships create",
				classification: {
					safeFlags: ["target-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["target-id"] === undefined) {
						argv["target-id"] = await promptForRequiredField(
							"target-id",
							"UUID of the target entity."
						);
					}
					if (argv["target-type"] === undefined) {
						argv["target-type"] = await promptForRequiredEnumField(
							"target-type",
							'Target type. "indicator" is not allowed (indicator↔indicator relationships are not supported).',
							["event", "tag"] as const
						);
					}
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredField(
							"type",
							"Relationship type."
						);
					}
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
					if (argv.dryRun) {
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								dataset_id: argv["dataset-id"],
								indicator_id: argv["indicator-id"],
							},
							{
								command:
									"cf cloudforce-one threat-intel indicators relationships create",
								path: "/accounts/{account_id}/cloudforce-one/events/dataset/{dataset_id}/indicators/{indicator_id}/relationships",
								pathParams: {
									dataset_id: "dataset-id",
									indicator_id: "indicator-id",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							dataset_id: argv["dataset-id"],
							indicator_id: argv["indicator-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						confidence: argv["confidence"],
						metadata: parseJsonMap(argv["metadata"], "metadata"),
						targetId: argv["target-id"],
						targetType: argv["target-type"],
						type: argv["type"],
					},
					[["metadata"]]
				);
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							dataset_id: argv["dataset-id"],
							indicator_id: argv["indicator-id"],
						},
						{
							command:
								"cf cloudforce-one threat-intel indicators relationships create",
							path: "/accounts/{account_id}/cloudforce-one/events/dataset/{dataset_id}/indicators/{indicator_id}/relationships",
							pathParams: {
								dataset_id: "dataset-id",
								indicator_id: "indicator-id",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						dataset_id: argv["dataset-id"],
						indicator_id: argv["indicator-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
