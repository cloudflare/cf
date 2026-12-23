import operation from "../../../_operations/zero-trust/dlp/document-fingerprints/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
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
				"$0 zero-trust dlp document-fingerprints update <document-fingerprint-id>\n\nUpdates metadata for an existing document fingerprint, such as its name or description."
			)
			.positional("document-fingerprint-id", {
				type: "string",
				description: "Document fingerprint ID",
				demandOption: true,
			}),
		{
			description: { type: "string", description: "The description field" },
			"match-percent": {
				type: "number",
				description: "The match_percent field",
			},
			name: { type: "string", description: "The name field" },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Attributes of the document fingerprint to update.",
			},
		}
	).coerce("match-percent", finiteNumber("--match-percent"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <document-fingerprint-id>",
	describe: "Update the attributes of a single document fingerprint.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dlp document-fingerprints update",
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
							command: "cf zero-trust dlp document-fingerprints update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"document-fingerprint-id": String(
									argv["document-fingerprint-id"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								document_fingerprint_id: argv["document-fingerprint-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							document_fingerprint_id: argv["document-fingerprint-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
					match_percent: argv["match-percent"],
					name: argv["name"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust dlp document-fingerprints update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"document-fingerprint-id": String(
								argv["document-fingerprint-id"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							document_fingerprint_id: argv["document-fingerprint-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						document_fingerprint_id: argv["document-fingerprint-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
