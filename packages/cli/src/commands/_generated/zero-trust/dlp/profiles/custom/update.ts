import operation from "../../../../_operations/zero-trust/dlp/profiles/custom/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust dlp profiles custom update <profile-id>\n\nUpdates a DLP custom profile."
			)
			.positional("profile-id", {
				type: "string",
				description: "Profile ID",
				demandOption: true,
			}),
		{
			"ai-context-enabled": {
				type: "boolean",
				description: "The ai_context_enabled field",
				defaultDescription: "false",
			},
			"allowed-match-count": {
				type: "number",
				description: "The allowed_match_count field",
			},
			"confidence-threshold": {
				type: "string",
				description: "The confidence_threshold field",
				defaultDescription: '"low"',
			},
			"context-awareness-enabled": {
				type: "boolean",
				description:
					"If true, scan the context of predefined entries to only return matches surrounded by keywords.",
				deprecated: true,
			},
			"context-awareness-skip-files": {
				type: "boolean",
				description:
					"If the content type is a file, skip context analysis and return all matches.",
				deprecated: true,
			},
			"data-classes": {
				type: "string",
				array: true,
				description:
					"Data class IDs to associate with the profile. If omitted, existing associations are unchanged.",
			},
			"data-tags": {
				type: "string",
				array: true,
				description:
					"Data tag IDs to associate with the profile. If omitted, existing associations are unchanged.",
			},
			description: {
				type: "string",
				description: "The description of the profile.",
			},
			entries: {
				type: "string",
				description:
					'Custom entries from this profile.\nIf this field is omitted, entries owned by this profile will not be changed. Provide as a JSON array of objects or null. Shape: [(({"enabled": boolean, "name": string, "pattern": {...}, "description"?: (string | null)} & {"entry_id": string}) | {"enabled": boolean, "name": string, "pattern": {...}, "description"?: (string | null)})]. ? marks optional keys.',
				deprecated: true,
			},
			name: { type: "string", description: "The name field" },
			"ocr-enabled": {
				type: "boolean",
				description: "The ocr_enabled field",
				defaultDescription: "false",
			},
			"sensitivity-levels": {
				type: "string",
				description:
					'Sensitivity levels to associate with the profile. If omitted, existing associations are unchanged. Provide as a JSON array of objects or null. Shape: [{"group_id": string, "level_id": string}].',
			},
			"shared-entries": {
				type: "string",
				description:
					'Other entries, e.g. predefined or integration. Provide as a JSON array of objects. Shape: [{"enabled": boolean, "entry_id": string}].',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). The updated parameters for the profile.",
			},
		}
	)
		.coerce("allowed-match-count", finiteNumber("--allowed-match-count"))
		.check((argv) => {
			const groupSet = [
				"context-awareness-enabled",
				"context-awareness-skip-files",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"context-awareness-enabled",
					"context-awareness-skip-files",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --context-awareness-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <profile-id>",
	describe: "Update custom profile",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dlp profiles custom update",
				classification: {
					safeFlags: [
						"ai-context-enabled",
						"context-awareness-enabled",
						"context-awareness-skip-files",
						"ocr-enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust dlp profiles custom update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dlp/profiles/custom/${argv["profile-id"] == null ? "<profile-id>" : encodeURIComponent(String(argv["profile-id"]))}`,
						pathParams: { "profile-id": String(argv["profile-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										ai_context_enabled: argv["ai-context-enabled"],
										allowed_match_count: argv["allowed-match-count"],
										confidence_threshold: argv["confidence-threshold"],
										context_awareness: {
											enabled: argv["context-awareness-enabled"],
											skip: {
												files: argv["context-awareness-skip-files"],
											},
										},
										data_classes: argv["data-classes"],
										data_tags: argv["data-tags"],
										description: argv["description"],
										entries: parseObjectArray(argv["entries"], "entries", true),
										name: argv["name"],
										ocr_enabled: argv["ocr-enabled"],
										sensitivity_levels: parseObjectArray(
											argv["sensitivity-levels"],
											"sensitivity-levels",
											true
										),
										shared_entries: parseObjectArray(
											argv["shared-entries"],
											"shared-entries"
										),
									}),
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
							profile_id: argv["profile-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					ai_context_enabled: argv["ai-context-enabled"],
					allowed_match_count: argv["allowed-match-count"],
					confidence_threshold: argv["confidence-threshold"],
					context_awareness: {
						enabled: argv["context-awareness-enabled"],
						skip: {
							files: argv["context-awareness-skip-files"],
						},
					},
					data_classes: argv["data-classes"],
					data_tags: argv["data-tags"],
					description: argv["description"],
					entries: parseObjectArray(argv["entries"], "entries", true),
					name: argv["name"],
					ocr_enabled: argv["ocr-enabled"],
					sensitivity_levels: parseObjectArray(
						argv["sensitivity-levels"],
						"sensitivity-levels",
						true
					),
					shared_entries: parseObjectArray(
						argv["shared-entries"],
						"shared-entries"
					),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						profile_id: argv["profile-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
