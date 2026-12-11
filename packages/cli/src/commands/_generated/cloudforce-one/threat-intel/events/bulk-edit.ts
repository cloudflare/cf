import operation from "../../../_operations/cloudforce-one/threat-intel/events/bulk-edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-edit command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one threat-intel events bulk-edit\n\nApplies the same field values to up to 100 events in one dataset. The `date` field can't be changed in bulk."
		)
		.option("dataset-id", {
			type: "string",
			description:
				"Dataset ID containing the events to update. Required to prevent cross-account modifications.",
		})
		.option("event-ids", {
			type: "string",
			array: true,
			description: "List of event UUIDs to update (1-100)",
		})
		.option("updates-attacker", {
			type: "string",
			description: "The updates.attacker field",
		})
		.option("updates-attacker-country", {
			type: "string",
			description: "The updates.attackerCountry field",
		})
		.option("updates-category", {
			type: "string",
			description: "The updates.category field",
		})
		.option("updates-created-at", {
			type: "string",
			description: "The updates.createdAt field",
		})
		.option("updates-event", {
			type: "string",
			description: "The updates.event field",
		})
		.option("updates-indicator", {
			type: "string",
			description: "The updates.indicator field",
		})
		.option("updates-indicator-type", {
			type: "string",
			description: "The updates.indicatorType field",
		})
		.option("updates-insight", {
			type: "string",
			description: "The updates.insight field",
		})
		.option("updates-raw-data", {
			type: "string",
			description:
				'The updates.raw.data field. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("updates-raw-source", {
			type: "string",
			description: "The updates.raw.source field",
		})
		.option("updates-raw-tlp", {
			type: "string",
			description: "The updates.raw.tlp field",
		})
		.option("updates-target-country", {
			type: "string",
			description: "The updates.targetCountry field",
		})
		.option("updates-target-industry", {
			type: "string",
			description: "The updates.targetIndustry field",
		})
		.option("updates-tlp", {
			type: "string",
			description: "The updates.tlp field",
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
	command: "bulk-edit",
	describe: "Update events in bulk",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events bulk-edit",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["dataset-id"] === undefined) {
						argv["dataset-id"] = await promptForRequiredField(
							"dataset-id",
							"Dataset ID containing the events to update. Required to prevent cross-account modifications."
						);
					}
					if (argv["event-ids"] === undefined) {
						throw new Error(
							"--event-ids is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events bulk-edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/update/bulk`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											datasetId: argv["dataset-id"],
											eventIds: argv["event-ids"],
											updates: {
												attacker: argv["updates-attacker"],
												attackerCountry: argv["updates-attacker-country"],
												category: argv["updates-category"],
												createdAt: argv["updates-created-at"],
												event: argv["updates-event"],
												indicator: argv["updates-indicator"],
												indicatorType: argv["updates-indicator-type"],
												insight: argv["updates-insight"],
												raw: {
													data: parseJsonMap(
														argv["updates-raw-data"],
														"updates-raw-data"
													),
													source: argv["updates-raw-source"],
													tlp: argv["updates-raw-tlp"],
												},
												targetCountry: argv["updates-target-country"],
												targetIndustry: argv["updates-target-industry"],
												tlp: argv["updates-tlp"],
											},
										},
										[["updates", "raw", "data"]],
										["updates"]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						datasetId: argv["dataset-id"],
						eventIds: argv["event-ids"],
						updates: {
							attacker: argv["updates-attacker"],
							attackerCountry: argv["updates-attacker-country"],
							category: argv["updates-category"],
							createdAt: argv["updates-created-at"],
							event: argv["updates-event"],
							indicator: argv["updates-indicator"],
							indicatorType: argv["updates-indicator-type"],
							insight: argv["updates-insight"],
							raw: {
								data: parseJsonMap(
									argv["updates-raw-data"],
									"updates-raw-data"
								),
								source: argv["updates-raw-source"],
								tlp: argv["updates-raw-tlp"],
							},
							targetCountry: argv["updates-target-country"],
							targetIndustry: argv["updates-target-industry"],
							tlp: argv["updates-tlp"],
						},
					},
					[["updates", "raw", "data"]],
					["updates"]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
