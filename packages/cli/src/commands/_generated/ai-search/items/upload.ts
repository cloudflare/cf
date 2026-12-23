import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * upload command
 * @generated from apis/overlays/ai-search.ts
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
				"$0 ai-search items upload <instance-id>\n\nUploads a file to a managed AI Search instance via multipart/form-data."
			)
			.positional("instance-id", {
				type: "string",
				description: "AI Search instance ID.",
				demandOption: true,
			}),
		{
			namespace: {
				type: "string",
				description: "Namespace to use for this operation.",
				demandOption: true,
			},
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
				description: "JSON string of custom metadata key-value pairs.",
			},
			"wait-for-completion": {
				type: "boolean",
				description:
					"Wait for indexing before responding. After processing, vector-indexed instances use any time remaining in a 25s wait budget to confirm Vectorize ingestion. Processing itself continues uninterrupted and can exceed that budget. If confirmation times out, the response returns the current item state and background indexing continues. Defaults to false.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "upload <instance-id>",
	describe: "Upload Item.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-search items upload",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (
					argv.body === undefined &&
					argv.file === undefined &&
					argv["metadata"] === undefined &&
					argv["wait-for-completion"] === undefined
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
					argv["metadata"] !== undefined ||
					argv["wait-for-completion"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("file", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv["metadata"] !== undefined)
						formData.append("metadata", String(argv["metadata"]));
					if (argv["wait-for-completion"] !== undefined)
						formData.append(
							"wait_for_completion",
							String(argv["wait-for-completion"])
						);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf ai-search items upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								namespace: String(argv["namespace"] ?? ""),
								"instance-id": String(argv["instance-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}/items`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}/items`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf ai-search items upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								namespace: String(argv["namespace"] ?? ""),
								"instance-id": String(argv["instance-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}/items`,
								{
									body: bodyData,
									headers: { "Content-Type": "multipart/form-data" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}/items`,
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
