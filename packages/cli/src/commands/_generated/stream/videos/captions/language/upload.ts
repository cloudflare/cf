import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * upload command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import { readFileForFlagAsPart } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 stream videos captions language upload <language>\n\nUploads the caption or subtitle file to the endpoint for a specific BCP47 language. One caption or subtitle file per language is allowed."
		)
		.positional("language", {
			type: "string",
			description: "The language tag in BCP 47 format.",
			demandOption: true,
		})
		.option("identifier", {
			type: "string",
			description: "A Cloudflare-generated unique identifier for a media item.",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.option("file", {
			type: "string",
			description: "Path to a file to upload as the request body",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "upload <language>",
	describe: "Upload captions or subtitles",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos captions language upload",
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
						formData.append("file", readFileForFlagAsPart(argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"PUT",
							`/accounts/${accountId}/stream/${encodeURIComponent(String(argv["identifier"]))}/captions/${encodeURIComponent(String(argv["language"]))}`,
							{ body: formData },
							{
								command: "cf stream videos captions language upload",
								path: "/accounts/{account_id}/stream/{identifier}/captions/{language}",
								pathParams: { identifier: "identifier", language: "language" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/stream/${encodeURIComponent(String(argv["identifier"]))}/captions/${encodeURIComponent(String(argv["language"]))}`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"PUT",
							`/accounts/${accountId}/stream/${encodeURIComponent(String(argv["identifier"]))}/captions/${encodeURIComponent(String(argv["language"]))}`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							},
							{
								command: "cf stream videos captions language upload",
								path: "/accounts/{account_id}/stream/{identifier}/captions/{language}",
								pathParams: { identifier: "identifier", language: "language" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/stream/${encodeURIComponent(String(argv["identifier"]))}/captions/${encodeURIComponent(String(argv["language"]))}`,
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
