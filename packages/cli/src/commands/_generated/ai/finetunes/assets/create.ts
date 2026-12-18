import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/ai.ts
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
			"$0 ai finetunes assets create <finetune-id>\n\nUploads training data assets for a Workers AI fine-tuning job."
		)
		.positional("finetune-id", {
			type: "string",
			description: "Finetune ID",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Finetune asset file upload.",
		})
		.option("file", {
			type: "string",
			description: "Path to a file to upload as the request body",
		})
		.option("file-name", {
			type: "string",
			description:
				"Name of the file (adapter_config.json or adapter_model.safetensors).",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <finetune-id>",
	describe: "Upload a Finetune Asset",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai finetunes assets create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (
					argv.body === undefined &&
					argv.file === undefined &&
					argv["file-name"] === undefined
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
					argv["file-name"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						formData.append("file", readFileForFlagAsPart(argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv["file-name"] !== undefined)
						formData.append("file_name", String(argv["file-name"]));
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/ai/finetunes/${encodeURIComponent(String(argv["finetune-id"]))}/finetune-assets`,
							{ body: formData },
							{
								command: "cf ai finetunes assets create",
								path: "/accounts/{account_id}/ai/finetunes/{finetune_id}/finetune-assets",
								pathParams: { finetune_id: "finetune-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai/finetunes/${encodeURIComponent(String(argv["finetune-id"]))}/finetune-assets`,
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
							`/accounts/${accountId}/ai/finetunes/${encodeURIComponent(String(argv["finetune-id"]))}/finetune-assets`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							},
							{
								command: "cf ai finetunes assets create",
								path: "/accounts/{account_id}/ai/finetunes/{finetune_id}/finetune-assets",
								pathParams: { finetune_id: "finetune-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai/finetunes/${encodeURIComponent(String(argv["finetune-id"]))}/finetune-assets`,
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
