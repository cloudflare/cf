import operation from "../../../_operations/cloudforce-one/threat-intel/events/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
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
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cloudforce-one threat-intel events edit <event-id>\n\nUpdates the given fields of an event and leaves the other fields unchanged. `datasetId` is required."
			)
			.positional("event-id", {
				type: "string",
				description: "Event UUID.",
				demandOption: true,
			}),
		{
			attacker: { type: "string", description: "The attacker field" },
			"attacker-country": {
				type: "string",
				description: "The attackerCountry field",
			},
			category: { type: "string", description: "The category field" },
			"created-at": { type: "string", description: "The createdAt field" },
			"dataset-id": {
				type: "string",
				description: "Dataset ID containing the event to update.",
			},
			date: { type: "string", description: "The date field" },
			event: { type: "string", description: "The event field" },
			indicator: { type: "string", description: "The indicator field" },
			"indicator-type": {
				type: "string",
				description: "The indicatorType field",
			},
			insight: { type: "string", description: "The insight field" },
			"raw-data": {
				type: "string",
				description:
					'The raw.data field. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"raw-source": { type: "string", description: "The raw.source field" },
			"raw-tlp": { type: "string", description: "The raw.tlp field" },
			"target-country": {
				type: "string",
				description: "The targetCountry field",
			},
			"target-industry": {
				type: "string",
				description: "The targetIndustry field",
			},
			tlp: { type: "string", description: "The tlp field" },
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <event-id>",
	describe: "Update an event",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events edit",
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
							"Dataset ID containing the event to update."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/${argv["event-id"] == null ? "<event-id>" : encodeURIComponent(String(argv["event-id"]))}`,
						pathParams: { "event-id": String(argv["event-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											attacker: argv["attacker"],
											attackerCountry: argv["attacker-country"],
											category: argv["category"],
											createdAt: argv["created-at"],
											datasetId: argv["dataset-id"],
											date: argv["date"],
											event: argv["event"],
											indicator: argv["indicator"],
											indicatorType: argv["indicator-type"],
											insight: argv["insight"],
											raw: {
												data: parseJsonMap(argv["raw-data"], "raw-data"),
												source: argv["raw-source"],
												tlp: argv["raw-tlp"],
											},
											targetCountry: argv["target-country"],
											targetIndustry: argv["target-industry"],
											tlp: argv["tlp"],
										},
										[["raw", "data"]]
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
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							event_id: argv["event-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						attacker: argv["attacker"],
						attackerCountry: argv["attacker-country"],
						category: argv["category"],
						createdAt: argv["created-at"],
						datasetId: argv["dataset-id"],
						date: argv["date"],
						event: argv["event"],
						indicator: argv["indicator"],
						indicatorType: argv["indicator-type"],
						insight: argv["insight"],
						raw: {
							data: parseJsonMap(argv["raw-data"], "raw-data"),
							source: argv["raw-source"],
							tlp: argv["raw-tlp"],
						},
						targetCountry: argv["target-country"],
						targetIndustry: argv["target-industry"],
						tlp: argv["tlp"],
					},
					[["raw", "data"]]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						event_id: argv["event-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
