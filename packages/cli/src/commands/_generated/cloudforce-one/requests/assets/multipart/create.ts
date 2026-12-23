import operation from "../../../../_operations/cloudforce-one/requests/assets/multipart/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/cloudforce-one.ts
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
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cloudforce-one requests assets multipart create <request-id>\n\nStarts a multipart upload for a file too large for a single request. Returns the upload id, key and part plan: send `part_count` parts of `part_size` bytes (the last may be smaller) to the parts endpoint, then complete."
			)
			.positional("request-id", {
				type: "string",
				description: "RFI UUID",
				demandOption: true,
			}),
		{
			"project-type": {
				type: "string",
				description:
					"RFI project type. Valid values: threat-intelligence, incident-response, ir-emergency-response, table-top, pentest, irp, threat-hunting, cybersecurity-assessment, react-general, legal-response, soc-alerts, demo",
				demandOption: true,
			},
			"content-type": {
				type: "string",
				description: "MIME type of the file.",
				choices: [
					"image/jpeg",
					"image/png",
					"image/gif",
					"application/pdf",
					"text/plain",
					"application/msword",
					"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
					"application/toml",
					"text/x-toml",
					"application/json",
					"text/yaml",
					"application/yaml",
					"text/x-yaml",
					"application/zip",
					"application/x-zip-compressed",
					"text/csv",
					"application/octet-stream",
				],
			},
			"file-name": {
				type: "string",
				description: "Original file name, shown on the request.",
			},
			"file-size": {
				type: "number",
				description: "Exact size of the whole file, in bytes.",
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
		}
	).coerce("file-size", finiteNumber("--file-size"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <request-id>",
	describe: "Start a chunked asset upload (Customer)",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one requests assets multipart create",
				classification: {
					safeFlags: ["content-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["content-type"] === undefined) {
						argv["content-type"] = await promptForRequiredEnumField(
							"content-type",
							"MIME type of the file.",
							[
								"image/jpeg",
								"image/png",
								"image/gif",
								"application/pdf",
								"text/plain",
								"application/msword",
								"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
								"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
								"application/toml",
								"text/x-toml",
								"application/json",
								"text/yaml",
								"application/yaml",
								"text/x-yaml",
								"application/zip",
								"application/x-zip-compressed",
								"text/csv",
								"application/octet-stream",
							] as const
						);
					}
					if (argv["file-name"] === undefined) {
						argv["file-name"] = await promptForRequiredField(
							"file-name",
							"Original file name, shown on the request."
						);
					}
					if (argv["file-size"] === undefined) {
						throw new Error(
							"--file-size is required (or pass --body with this field set)."
						);
					}
				};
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
							command: "cf cloudforce-one requests assets multipart create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"project-type": String(argv["project-type"] ?? ""),
								"request-id": String(argv["request-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								project_type: argv["project-type"],
								request_id: argv["request-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							project_type: argv["project-type"],
							request_id: argv["request-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					content_type: argv["content-type"],
					file_name: argv["file-name"],
					file_size: argv["file-size"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf cloudforce-one requests assets multipart create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"project-type": String(argv["project-type"] ?? ""),
							"request-id": String(argv["request-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							project_type: argv["project-type"],
							request_id: argv["request-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						project_type: argv["project-type"],
						request_id: argv["request-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
