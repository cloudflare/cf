import operation from "../_operations/images/direct-upload.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * direct-upload command
 * @generated from apis/overlays/images.ts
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
		yargs.usage(
			"$0 images direct-upload\n\nDirect uploads allow users to upload images without API keys. A common use case are web apps, client-side applications, or mobile devices where users upload content directly to Cloudflare Images. This method creates a draft record for a future image. It returns an upload URL and an image identifier. To verify if the image itself has been uploaded, send an image details request (accounts/:account_identifier/images/v1/:identifier), and check that the `draft: true` property is not present."
		),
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
			creator: {
				type: "string",
				description: "Can set the creator field with an internal user ID.",
			},
			expiry: {
				type: "string",
				description:
					"The date after which the upload will not be accepted. Minimum: Now + 2 minutes. Maximum: Now + 6 hours.",
			},
			id: {
				type: "string",
				description:
					"Optional Image Custom ID. Up to 1024 chars. Can include any number of subpaths, and utf8 characters. Cannot start nor end with a / (forward slash). Cannot be a UUID.",
			},
			metadata: {
				type: "string",
				description:
					"User modifiable key-value store. Can be used for keeping references to another system of record, for managing images.",
			},
			"require-signed-urls": {
				type: "boolean",
				description:
					"Indicates whether the image requires a signature token to be accessed.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "direct-upload",
	describe: "Create authenticated direct upload URL V2",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "images direct-upload",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (
					argv.file !== undefined ||
					argv.body !== undefined ||
					argv["creator"] !== undefined ||
					argv["expiry"] !== undefined ||
					argv["id"] !== undefined ||
					argv["metadata"] !== undefined ||
					argv["require-signed-urls"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("file", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv["creator"] !== undefined)
						formData.append("creator", String(argv["creator"]));
					if (argv["expiry"] !== undefined)
						formData.append("expiry", String(argv["expiry"]));
					if (argv["id"] !== undefined)
						formData.append("id", String(argv["id"]));
					if (argv["metadata"] !== undefined) {
						const v = argv["metadata"];
						formData.append(
							"metadata",
							typeof v === "string" ? v : JSON.stringify(v)
						);
					}
					if (argv["require-signed-urls"] !== undefined)
						formData.append(
							"requireSignedURLs",
							String(argv["require-signed-urls"])
						);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf images direct-upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/images/v2/direct_upload`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/images/v2/direct_upload`,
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
							command: "cf images direct-upload",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/images/v2/direct_upload`,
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
							`/accounts/${accountId}/images/v2/direct_upload`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf images direct-upload",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, { account_id: accountId }),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
