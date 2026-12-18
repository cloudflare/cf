import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * to-markdown command
 * @generated from apis/overlays/ai.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import {
	readFileForFlagAsPart,
	readMultipartFile,
} from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai to-markdown\n\nConverts files uploaded as multipart form data into Markdown using Workers AI. Returns a conversion result for each file. Use the supported-formats endpoint to check accepted file types."
		)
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
		})
		.option("files", {
			type: "string",
			array: true,
			requiresArg: true,
			description:
				"File path for the `files` form field. Repeat for multiple files. Files to convert, supplied as multipart file uploads.",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "to-markdown",
	describe: "Convert uploaded files to Markdown",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai to-markdown",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (
					argv.body === undefined &&
					argv.file === undefined &&
					argv["files"] === undefined
				) {
					throw new Error(
						"--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
					);
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (
					argv.file !== undefined ||
					argv.body !== undefined ||
					argv["files"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						formData.append("files", readFileForFlagAsPart(argv.file));
					} else if (argv.body !== undefined) {
						formData.append("files", argv.body);
					}
					if (argv["files"] !== undefined) {
						for (const filePath of argv["files"]) {
							formData.append("files", readMultipartFile(filePath, "files"));
						}
					}
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/ai/tomarkdown`,
							{ body: formData },
							{
								command: "cf ai to-markdown",
								path: "/accounts/{account_id}/ai/tomarkdown",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai/tomarkdown`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/ai/tomarkdown`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							},
							{
								command: "cf ai to-markdown",
								path: "/accounts/{account_id}/ai/tomarkdown",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai/tomarkdown`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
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
