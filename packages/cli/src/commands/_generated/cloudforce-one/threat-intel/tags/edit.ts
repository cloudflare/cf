import operation from "../../../_operations/cloudforce-one/threat-intel/tags/edit.js";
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
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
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
				"$0 cloudforce-one threat-intel tags edit <tag-uuid>\n\nUpdates the given fields of a tag and returns the complete tag."
			)
			.positional("tag-uuid", {
				type: "string",
				description: "Tag UUID.",
				demandOption: true,
			}),
		{
			"alias-group-names": {
				type: "string",
				array: true,
				description: "The aliasGroupNames field",
			},
			"alias-group-names-internal": {
				type: "string",
				array: true,
				description: "The aliasGroupNamesInternal field",
			},
			aliases: {
				type: "string",
				description:
					'Structured aliases ({ value, confidence 1-10, tlp }). Public: returned to all accounts with per-entry TLP filtering (entries with tlp: purple are removed for non-CFONE accounts). Provide as a JSON array of objects. Shape: [{"value": string, "confidence"?: (number | null), "tlp"?: ("red" | "amber" | "amber-strict" | ...more | null)}]. ? marks optional keys.',
			},
			"category-uuid": {
				type: "string",
				description:
					"Tag type (category) UUID. When changed, existing `properties` are re-validated against the new category's schema (400 on mismatch). Set to null to unlink (typeless; properties stop being validated).",
			},
			confidence: {
				type: "number",
				description:
					"Overall tag confidence (1-10). Omit to preserve existing.",
			},
			"date-of-discovery": {
				type: "string",
				description:
					"Date of discovery (ISO YYYY-MM-DD). Omit to preserve existing.",
			},
			description: { type: "string", description: "The description field" },
			"external-reference-links": {
				type: "string",
				array: true,
				description: "The externalReferenceLinks field",
			},
			"external-references": {
				type: "string",
				description:
					'Structured external references ({ url, description }). Public: returned to all accounts. Provide as a JSON array of objects. Shape: [{"url": string, "description"?: (string | null)}]. ? marks optional keys.',
			},
			"internal-aliases": {
				type: "string",
				description:
					'Owner-private structured aliases ({ value, confidence 1-10, tlp }). Returned to the owning account and omitted from shared-catalog non-owner responses. Provide as a JSON array of objects. Shape: [{"value": string, "confidence"?: (number | null), "tlp"?: ("red" | "amber" | "amber-strict" | ...more | null)}]. ? marks optional keys.',
			},
			"internal-description": {
				type: "string",
				description: "The internalDescription field",
			},
			"last-seen": { type: "string", description: "The lastSeen field" },
			properties: {
				type: "string",
				description:
					'Custom field values blob. When omitted, the existing value is preserved. When provided, performs a shallow per-key merge over the stored value (unmentioned keys are retained). Setting an individual key to null deletes that key. Validation runs against the merged result, so a partial update may omit a schema-required key if the stored value supplies it. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			tlp: {
				type: "string",
				description:
					"Tag-level TLP marking. Omit to preserve existing. Cannot be cleared to null.",
				choices: [
					"red",
					"amber",
					"amber-strict",
					"green",
					"clear",
					"purple",
					"amber+strict",
				],
			},
			value: { type: "string", description: "The value field" },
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
	command: "edit <tag-uuid>",
	describe: "Update a tag",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel tags edit",
				classification: {
					safeFlags: ["tlp", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel tags edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/tags/${argv["tag-uuid"] == null ? "<tag-uuid>" : encodeURIComponent(String(argv["tag-uuid"]))}`,
						pathParams: { "tag-uuid": String(argv["tag-uuid"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											aliasGroupNames: argv["alias-group-names"],
											aliasGroupNamesInternal:
												argv["alias-group-names-internal"],
											aliases: parseObjectArray(argv["aliases"], "aliases"),
											categoryUuid: argv["category-uuid"],
											confidence: argv["confidence"],
											dateOfDiscovery: argv["date-of-discovery"],
											description: argv["description"],
											externalReferenceLinks: argv["external-reference-links"],
											externalReferences: parseObjectArray(
												argv["external-references"],
												"external-references"
											),
											internalAliases: parseObjectArray(
												argv["internal-aliases"],
												"internal-aliases"
											),
											internalDescription: argv["internal-description"],
											lastSeen: argv["last-seen"],
											properties: parseJsonMap(
												argv["properties"],
												"properties"
											),
											tlp: argv["tlp"],
											value: argv["value"],
										},
										[["properties"]]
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
							tag_uuid: argv["tag-uuid"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						aliasGroupNames: argv["alias-group-names"],
						aliasGroupNamesInternal: argv["alias-group-names-internal"],
						aliases: parseObjectArray(argv["aliases"], "aliases"),
						categoryUuid: argv["category-uuid"],
						confidence: argv["confidence"],
						dateOfDiscovery: argv["date-of-discovery"],
						description: argv["description"],
						externalReferenceLinks: argv["external-reference-links"],
						externalReferences: parseObjectArray(
							argv["external-references"],
							"external-references"
						),
						internalAliases: parseObjectArray(
							argv["internal-aliases"],
							"internal-aliases"
						),
						internalDescription: argv["internal-description"],
						lastSeen: argv["last-seen"],
						properties: parseJsonMap(argv["properties"], "properties"),
						tlp: argv["tlp"],
						value: argv["value"],
					},
					[["properties"]]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						tag_uuid: argv["tag-uuid"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
