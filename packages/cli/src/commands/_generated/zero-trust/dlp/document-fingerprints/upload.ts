import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * upload command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formFile, readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust dlp document-fingerprints upload <document-fingerprint-id>\n\nUploads a new document to create or update a fingerprint. The document structure is analyzed to enable detection of similar documents."
			)
			.positional("document-fingerprint-id", {
				type: "string",
				description: "Document fingerprint ID",
				demandOption: true,
			}),
		{
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "File used for document fingerprinting.",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "upload <document-fingerprint-id>",
	describe: "Uploads a new version for a document fingerprint.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dlp document-fingerprints upload",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.body === undefined && argv.file === undefined) {
					throw new Error(
						"--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
					);
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.file !== undefined || argv.body !== undefined) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("file", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust dlp document-fingerprints upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"document-fingerprint-id": String(
									argv["document-fingerprint-id"] ?? ""
								),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/dlp/document_fingerprints/${encodeURIComponent(String(argv["document-fingerprint-id"]))}`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/dlp/document_fingerprints/${encodeURIComponent(String(argv["document-fingerprint-id"]))}`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust dlp document-fingerprints upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"document-fingerprint-id": String(
									argv["document-fingerprint-id"] ?? ""
								),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/dlp/document_fingerprints/${encodeURIComponent(String(argv["document-fingerprint-id"]))}`,
								{
									body: bodyData,
									headers: { "Content-Type": "multipart/form-data" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/dlp/document_fingerprints/${encodeURIComponent(String(argv["document-fingerprint-id"]))}`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
			}
		),
};

export default command;
