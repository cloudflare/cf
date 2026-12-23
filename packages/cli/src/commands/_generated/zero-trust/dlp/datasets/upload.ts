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
import { readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust dlp datasets upload <dataset-version>\n\nThis is used for single-column EDMv1 and Custom Word Lists. The EDM format can only be created in the Cloudflare dashboard. For other clients, this operation can only be used for non-secret Custom Word Lists. The body must be a UTF-8 encoded, newline (NL or CRNL) separated list of words to be matched."
			)
			.positional("dataset-version", {
				type: "string",
				description: "Version",
				demandOption: true,
			}),
		{
			"dataset-id": {
				type: "string",
				description: "Dataset ID",
				demandOption: true,
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Dataset. For custom wordlists this contains UTF-8 patterns separated by newline characters.",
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
	command: "upload <dataset-version>",
	describe: "Upload a new version of a dataset",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dlp datasets upload",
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

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust dlp datasets upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"dataset-id": String(argv["dataset-id"] ?? ""),
								"dataset-version": String(argv["dataset-version"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/dlp/datasets/${encodeURIComponent(String(argv["dataset-id"]))}/upload/${encodeURIComponent(String(argv["dataset-version"]))}`,
								{
									body: fileContent,
									headers: { "Content-Type": "application/octet-stream" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/dlp/datasets/${encodeURIComponent(String(argv["dataset-id"]))}/upload/${encodeURIComponent(String(argv["dataset-version"]))}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/octet-stream" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust dlp datasets upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"dataset-id": String(argv["dataset-id"] ?? ""),
								"dataset-version": String(argv["dataset-version"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/dlp/datasets/${encodeURIComponent(String(argv["dataset-id"]))}/upload/${encodeURIComponent(String(argv["dataset-version"]))}`,
								{
									body: bodyData,
									headers: { "Content-Type": "application/octet-stream" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/dlp/datasets/${encodeURIComponent(String(argv["dataset-id"]))}/upload/${encodeURIComponent(String(argv["dataset-version"]))}`,
							{
								body: bodyData,
								headers: { "Content-Type": "application/octet-stream" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
			}
		),
};

export default command;
