import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/browser.ts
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
				"$0 browser watermarks replace <watermarkId>\n\nReplaces a watermark with the provided state. All metadata fields are required. Logo field absent means keep the existing logo; logo field present but empty/null means remove the logo; logo field present with a file means replace the logo. The watermark must have at least a logo or text."
			)
			.positional("watermark-id", {
				type: "string",
				description: "Watermark UUID",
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
				description: "Raw JSON request body (bypasses individual flags)",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
			metadata: {
				type: "string",
				description: "Watermark fields, sent as a JSON-encoded part",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <watermarkId>",
	describe: "Update a watermark",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser watermarks replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (
					argv.body === undefined &&
					argv.file === undefined &&
					argv["metadata"] === undefined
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
					argv["metadata"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("logo", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("logo", argv.body);
					}
					if (argv["metadata"] !== undefined) {
						const v = argv["metadata"];
						formData.append(
							"metadata",
							typeof v === "string" ? v : JSON.stringify(v)
						);
					}
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf browser watermarks replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"watermark-id": String(argv["watermark-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/browser/watermarks/${encodeURIComponent(String(argv["watermark-id"]))}`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/browser/watermarks/${encodeURIComponent(String(argv["watermark-id"]))}`,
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
							command: "cf browser watermarks replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"watermark-id": String(argv["watermark-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/browser/watermarks/${encodeURIComponent(String(argv["watermark-id"]))}`,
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
							`/accounts/${accountId}/browser/watermarks/${encodeURIComponent(String(argv["watermark-id"]))}`,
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
