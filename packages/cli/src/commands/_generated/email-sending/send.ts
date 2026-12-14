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
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 email-sending send\n\nSend an email for the specified account using the structured builder. Provide the sender, recipients, subject, and at least one of text or html; attachments are optional."
		)
		.option("attachments", {
			type: "string",
			description:
				'File attachments and inline images. Provide as a JSON array of objects. Shape: [({"content": string, "content_id": string, "disposition": "inline", "filename": string, "type": string} | {"content": string, "disposition": "attachment", "filename": string, "type": string})].',
		})
		.option("bcc-address", {
			type: "string",
			description: "Email address (e.g., 'user@example.com').",
		})
		.option("bcc-name", {
			type: "string",
			description:
				"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
		})
		.option("cc-address", {
			type: "string",
			description: "Email address (e.g., 'user@example.com').",
		})
		.option("cc-name", {
			type: "string",
			description:
				"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
		})
		.option("from-address", {
			type: "string",
			description: "Email address (e.g., 'user@example.com').",
		})
		.option("from-name", {
			type: "string",
			description:
				"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
		})
		.option("headers", {
			type: "string",
			description:
				'Custom email headers as key-value pairs. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("html", {
			type: "string",
			description:
				"HTML body of the email. Provide at least one of text or html (non-empty).",
		})
		.option("reply-to-address", {
			type: "string",
			description: "Email address (e.g., 'user@example.com').",
		})
		.option("reply-to-name", {
			type: "string",
			description:
				"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
		})
		.option("subject", { type: "string", description: "Email subject line." })
		.option("text", {
			type: "string",
			description:
				"Plain text body of the email. Provide at least one of text or html (non-empty).",
		})
		.option("to-address", {
			type: "string",
			description: "Email address (e.g., 'user@example.com').",
		})
		.option("to-name", {
			type: "string",
			description:
				"Display name for the email address (e.g., 'John Doe'). Optional; set to null or leave it unset to send the address on its own.",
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
