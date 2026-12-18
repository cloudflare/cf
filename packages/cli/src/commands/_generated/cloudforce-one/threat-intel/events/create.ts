import operation from "../../../_operations/cloudforce-one/threat-intel/events/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one threat-intel events create\n\nCreates an event in the dataset given by `datasetId`. Omitting `datasetId` is deprecated: the event is created in the default Cloudforce One Threat Events dataset, and a future release will reject the request. To create a dataset, use `threat-intel datasets create`."
		)
		.option("account-id-body", {
			type: "number",
			description: "The accountId field",
		})
		.coerce("account-id-body", finiteNumber("--account-id-body"))
		.option("attacker", { type: "string", description: "The attacker field" })
		.option("attacker-country", {
			type: "string",
			description: "The attackerCountry field",
		})
		.option("category", { type: "string", description: "The category field" })
		.option("dataset-attributes", {
			type: "string",
			description:
				'Dataset-specific attributes as a JSON object, at most 16 KiB when serialized. Accepted only for datasets that support event attributes. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("dataset-id", {
			type: "string",
			description: "The datasetId field",
		})
		.option("date", { type: "string", description: "The date field" })
		.option("event", { type: "string", description: "The event field" })
		.option("indicator", { type: "string", description: "The indicator field" })
		.option("indicator-type", {
			type: "string",
			description: "The indicatorType field",
		})
		.option("indicators", {
			type: "string",
			description:
				'Array of indicators for this event. Supports multiple indicators per event for complex scenarios. Provide as a JSON array of objects. Shape: [{"indicatorType": string, "value": string}].',
		})
		.option("insight", { type: "string", description: "The insight field" })
		.option("raw-data", {
			type: "string",
			description:
				'The raw.data field. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("raw-source", {
			type: "string",
			description: "The raw.source field",
		})
		.option("raw-tlp", { type: "string", description: "The raw.tlp field" })
		.option("source-resource-id", {
			type: "string",
			description: "The source.resourceId field",
		})
		.option("source-resource-type", {
			type: "string",
			description: "The source.resourceType field",
			choices: ["article"],
		})
		.option("source-system", {
			type: "string",
			description: "The source.system field",
			choices: ["threat-signals"],
		})
		.option("source-title", {
			type: "string",
			description:
				"Threat Signals article title; null for historical provenance without a stored title.",
		})
		.option("tags", {
			type: "string",
			array: true,
			description: "The tags field",
		})
		.option("target-country", {
			type: "string",
			description: "The targetCountry field",
		})
		.option("target-industry", {
			type: "string",
			description: "The targetIndustry field",
		})
		.option("tlp", { type: "string", description: "The tlp field" })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.check((argv) => {
			const groupSet = [
				"source-resource-id",
				"source-resource-type",
				"source-system",
				"source-title",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"source-resource-id",
					"source-resource-type",
					"source-system",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --source-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create an event",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events create",
				classification: {
					safeFlags: ["source-resource-type", "source-system", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["category"] === undefined) {
						argv["category"] = await promptForRequiredField(
							"category",
							"The category field"
						);
					}
					if (argv["date"] === undefined) {
						argv["date"] = await promptForRequiredField(
							"date",
							"The date field"
						);
					}
					if (argv["event"] === undefined) {
						argv["event"] = await promptForRequiredField(
							"event",
							"The event field"
						);
					}
					if (argv["raw-data"] === undefined) {
						throw new Error(
							"--raw-data is required (or pass --body with this field set)."
						);
					}
					if (argv["tlp"] === undefined) {
						argv["tlp"] = await promptForRequiredField("tlp", "The tlp field");
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/create`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body, [
										{ path: ["raw", "data"], flag: "raw-data" },
									])
								: compactBody(
										{
											accountId: argv["account-id-body"],
											attacker: argv["attacker"],
											attackerCountry: argv["attacker-country"],
											category: argv["category"],
											datasetAttributes: parseJsonMap(
												argv["dataset-attributes"],
												"dataset-attributes"
											),
											datasetId: argv["dataset-id"],
											date: argv["date"],
											event: argv["event"],
											indicator: argv["indicator"],
											indicatorType: argv["indicator-type"],
											indicators: parseObjectArray(
												argv["indicators"],
												"indicators"
											),
											insight: argv["insight"],
											raw: {
												data: parseJsonMap(argv["raw-data"], "raw-data", true),
												source: argv["raw-source"],
												tlp: argv["raw-tlp"],
											},
											source: {
												resourceId: argv["source-resource-id"],
												resourceType: argv["source-resource-type"],
												system: argv["source-system"],
												title: argv["source-title"],
											},
											tags: argv["tags"],
											targetCountry: argv["target-country"],
											targetIndustry: argv["target-industry"],
											tlp: argv["tlp"],
										},
										[["datasetAttributes"], ["raw", "data"]]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? parseBody(argv.body, [
								{ path: ["raw", "data"], flag: "raw-data" },
							])
						: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						accountId: argv["account-id-body"],
						attacker: argv["attacker"],
						attackerCountry: argv["attacker-country"],
						category: argv["category"],
						datasetAttributes: parseJsonMap(
							argv["dataset-attributes"],
							"dataset-attributes"
						),
						datasetId: argv["dataset-id"],
						date: argv["date"],
						event: argv["event"],
						indicator: argv["indicator"],
						indicatorType: argv["indicator-type"],
						indicators: parseObjectArray(argv["indicators"], "indicators"),
						insight: argv["insight"],
						raw: {
							data: parseJsonMap(argv["raw-data"], "raw-data", true),
							source: argv["raw-source"],
							tlp: argv["raw-tlp"],
						},
						source: {
							resourceId: argv["source-resource-id"],
							resourceType: argv["source-resource-type"],
							system: argv["source-system"],
							title: argv["source-title"],
						},
						tags: argv["tags"],
						targetCountry: argv["target-country"],
						targetIndustry: argv["target-industry"],
						tlp: argv["tlp"],
					},
					[["datasetAttributes"], ["raw", "data"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
