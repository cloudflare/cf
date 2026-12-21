import operation from "../_operations/email-sending/send.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * send command
 * @generated from apis/overlays/email-sending.ts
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
		yargs.usage(
			"$0 email-sending send\n\nSend an email for the specified account using the structured builder. Provide the sender, recipients, subject, and at least one of text or html; attachments are optional."
		),
		{
			attachments: {
				type: "string",
				description:
					'File attachments and inline images. Provide as a JSON array of objects. Shape: [({"content": string, "content_id": string, "disposition": "inline", "filename": string, "type": string} | {"content": string, "disposition": "attachment", "filename": string, "type": string})].',
			},
			"bcc-address": {
				type: "string",
				description: "Email address (e.g., 'user@example.com').",
			},
			"bcc-name": {
				type: "string",
				description:
					"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
			},
			"cc-address": {
				type: "string",
				description: "Email address (e.g., 'user@example.com').",
			},
			"cc-name": {
				type: "string",
				description:
					"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
			},
			"from-address": {
				type: "string",
				description: "Email address (e.g., 'user@example.com').",
			},
			"from-name": {
				type: "string",
				description:
					"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
			},
			headers: {
				type: "string",
				description:
					'Custom email headers as key-value pairs. Provide as a JSON object. Shape: {"<key>": string}.',
			},
			html: {
				type: "string",
				description:
					"HTML body of the email. Provide at least one of text or html (non-empty).",
			},
			"reply-to-address": {
				type: "string",
				description: "Email address (e.g., 'user@example.com').",
			},
			"reply-to-name": {
				type: "string",
				description:
					"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
			},
			subject: { type: "string", description: "Email subject line." },
			text: {
				type: "string",
				description:
					"Plain text body of the email. Provide at least one of text or html (non-empty).",
			},
			"to-address": {
				type: "string",
				description: "Email address (e.g., 'user@example.com').",
			},
			"to-name": {
				type: "string",
				description:
					"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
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
	)
		.implies("bcc-name", ["bcc-address"])
		.implies("cc-name", ["cc-address"])
		.implies("from-name", ["from-address"])
		.implies("reply-to-name", ["reply-to-address"])
		.implies("to-name", ["to-address"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "send",
	describe: "Send an email",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-sending send",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["subject"] === undefined) {
						argv["subject"] = await promptForRequiredField(
							"subject",
							"Email subject line."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-sending send",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email/sending/send`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											attachments: parseObjectArray(
												argv["attachments"],
												"attachments"
											),
											bcc: {
												address: argv["bcc-address"],
												name: argv["bcc-name"],
											},
											cc: {
												address: argv["cc-address"],
												name: argv["cc-name"],
											},
											from: {
												address: argv["from-address"],
												name: argv["from-name"],
											},
											headers: parseJsonMap(argv["headers"], "headers"),
											html: argv["html"],
											reply_to: {
												address: argv["reply-to-address"],
												name: argv["reply-to-name"],
											},
											subject: argv["subject"],
											text: argv["text"],
											to: {
												address: argv["to-address"],
												name: argv["to-name"],
											},
										},
										[["headers"]]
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
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						attachments: parseObjectArray(argv["attachments"], "attachments"),
						bcc: {
							address: argv["bcc-address"],
							name: argv["bcc-name"],
						},
						cc: {
							address: argv["cc-address"],
							name: argv["cc-name"],
						},
						from: {
							address: argv["from-address"],
							name: argv["from-name"],
						},
						headers: parseJsonMap(argv["headers"], "headers"),
						html: argv["html"],
						reply_to: {
							address: argv["reply-to-address"],
							name: argv["reply-to-name"],
						},
						subject: argv["subject"],
						text: argv["text"],
						to: {
							address: argv["to-address"],
							name: argv["to-name"],
						},
					},
					[["headers"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
