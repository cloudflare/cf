import operation from "../../../../_operations/cloudforce-one/requests/assets/multipart/complete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * complete command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cloudforce-one requests assets multipart complete <request-id>\n\nJoins the uploaded parts and records the file as an asset on the request. Size, name and type are taken from what was stored. Safe to retry with the same body: a retry returns the same asset."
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
			description: {
				type: "string",
				description: "Optional description of the file.",
			},
			key: {
				type: "string",
				description: "Upload key returned when the upload was started.",
			},
			metadata: {
				type: "string",
				description:
					'Optional string key/value metadata. Provide as a JSON object. Shape: {"<key>": string}.',
			},
			parts: {
				type: "string",
				description:
					'Every uploaded part, in part-number order. Provide as a JSON array of objects. Shape: [{"etag": string, "part_number": number}].',
			},
			"upload-id": {
				type: "string",
				description: "Upload id returned when the upload was started.",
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "complete <request-id>",
	describe: "Complete a chunked asset upload (Customer)",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one requests assets multipart complete",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["key"] === undefined) {
						argv["key"] = await promptForRequiredField(
							"key",
							"Upload key returned when the upload was started."
						);
					}
					if (argv["parts"] === undefined) {
						throw new Error(
							"--parts is required (or pass --body with this field set)."
						);
					}
					if (argv["upload-id"] === undefined) {
						argv["upload-id"] = await promptForRequiredField(
							"upload-id",
							"Upload id returned when the upload was started."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one requests assets multipart complete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/requests/${argv["project-type"] == null ? "<project-type>" : encodeURIComponent(String(argv["project-type"]))}/${argv["request-id"] == null ? "<request-id>" : encodeURIComponent(String(argv["request-id"]))}/assets/multipart/complete`,
						pathParams: {
							"project-type": String(argv["project-type"] ?? ""),
							"request-id": String(argv["request-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											description: argv["description"],
											key: argv["key"],
											metadata: parseJsonMap(argv["metadata"], "metadata"),
											parts: parseObjectArray(argv["parts"], "parts"),
											upload_id: argv["upload-id"],
										},
										[["metadata"]]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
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
				const bodyData = compactBody(
					{
						description: argv["description"],
						key: argv["key"],
						metadata: parseJsonMap(argv["metadata"], "metadata"),
						parts: parseObjectArray(argv["parts"], "parts"),
						upload_id: argv["upload-id"],
					},
					[["metadata"]]
				);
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
