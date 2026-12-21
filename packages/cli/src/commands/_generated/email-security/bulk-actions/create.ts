import operation from "../../_operations/email-security/bulk-actions/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/email-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredEnumField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 email-security bulk-actions create\n\nCreates a new bulk action job to move or release messages that match the provided search parameters. To move or release an explicit list of known messages instead of a search, use the move or release endpoints."
		),
		{
			action: {
				type: "string",
				description:
					"The action the job performs on every message matching the search parameters.",
				choices: ["MOVE", "RELEASE"],
			},
			comment: {
				type: "string",
				description: "Optional note describing the job.",
			},
			destination: {
				type: "string",
				description: "Required when action is 'MOVE'.",
				choices: [
					"Inbox",
					"JunkEmail",
					"DeletedItems",
					"RecoverableItemsDeletions",
					"RecoverableItemsPurges",
				],
			},
			"expected-disposition": {
				type: "string",
				description: "Nonfunctional field. End of life: December 1, 2026.",
				deprecated: true,
				choices: [
					"MALICIOUS",
					"MALICIOUS-BEC",
					"SUSPICIOUS",
					"SPOOF",
					"SPAM",
					"BULK",
					"ENCRYPTED",
					"EXTERNAL",
					"UNKNOWN",
					"NONE",
				],
			},
			"search-params-action-log": {
				type: "boolean",
				description:
					"Deprecated, use `GET /investigate/{investigate_id}/action_log` instead. End of life: November 1, 2026.",
				deprecated: true,
				defaultDescription: "false",
			},
			"search-params-alert-id": {
				type: "string",
				description: "Alert ID of the detection to filter by.",
			},
			"search-params-delivery-status": {
				type: "string",
				description: "Delivery status to filter by.",
				choices: [
					"delivered",
					"moved",
					"quarantined",
					"rejected",
					"deferred",
					"bounced",
					"queued",
					"move_failed",
				],
			},
			"search-params-detections-only": {
				type: "boolean",
				description: "Whether to include only detections in search results.",
				defaultDescription: "true",
			},
			"search-params-domain": {
				type: "string",
				description:
					"Match messages that mention this domain — sender domain, recipient domain, or a domain in a link.",
			},
			"search-params-end": {
				type: "string",
				description: "End of search date range.",
			},
			"search-params-exact-subject": {
				type: "string",
				description:
					"Match messages whose subject line equals this value exactly.",
			},
			"search-params-final-disposition": {
				type: "string",
				description: "Dispositions to filter by.",
				choices: [
					"MALICIOUS",
					"MALICIOUS-BEC",
					"SUSPICIOUS",
					"SPOOF",
					"SPAM",
					"BULK",
					"ENCRYPTED",
					"EXTERNAL",
					"UNKNOWN",
					"NONE",
				],
			},
			"search-params-message-action": {
				type: "string",
				description: "Message actions to filter by.",
				choices: ["PREVIEW", "QUARANTINE_RELEASED", "MOVED"],
			},
			"search-params-message-id": {
				type: "string",
				description: "Message-ID header value to filter by.",
			},
			"search-params-metric": {
				type: "string",
				description: "Metric name to filter the search by.",
			},
			"search-params-query": {
				type: "string",
				description: "Space-delimited search term. Case-insensitive.",
			},
			"search-params-recipient": {
				type: "string",
				description:
					"Match messages whose recipient is this email address or domain.",
			},
			"search-params-sender": {
				type: "string",
				description:
					"Match messages whose sender is this email address or domain.",
			},
			"search-params-smtp-helo-ip": {
				type: "string",
				description:
					"Matches messages whose SMTP HELO server IP address equals this value.",
			},
			"search-params-start": {
				type: "string",
				description: "Beginning of search date range.",
			},
			"search-params-subject": {
				type: "string",
				description:
					"Match messages whose subject contains these keywords, in any order.",
			},
			"search-params-submissions": {
				type: "boolean",
				description:
					"Whether to search reclassification submissions instead of original messages.",
				defaultDescription: "false",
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
	command: "create",
	describe: "Create a bulk action job",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security bulk-actions create",
				classification: {
					safeFlags: [
						"action",
						"destination",
						"expected-disposition",
						"search-params-action-log",
						"search-params-delivery-status",
						"search-params-detections-only",
						"search-params-final-disposition",
						"search-params-message-action",
						"search-params-submissions",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["action"] === undefined) {
						argv["action"] = await promptForRequiredEnumField(
							"action",
							"The action the job performs on every message matching the search parameters.",
							["MOVE", "RELEASE"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-security bulk-actions create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email-security/investigate/bulk`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											action: argv["action"],
											comment: argv["comment"],
											destination: argv["destination"],
											expected_disposition: argv["expected-disposition"],
											search_params: {
												action_log: argv["search-params-action-log"],
												alert_id: argv["search-params-alert-id"],
												delivery_status: argv["search-params-delivery-status"],
												detections_only: argv["search-params-detections-only"],
												domain: argv["search-params-domain"],
												end: argv["search-params-end"],
												exact_subject: argv["search-params-exact-subject"],
												final_disposition:
													argv["search-params-final-disposition"],
												message_action: argv["search-params-message-action"],
												message_id: argv["search-params-message-id"],
												metric: argv["search-params-metric"],
												query: argv["search-params-query"],
												recipient: argv["search-params-recipient"],
												sender: argv["search-params-sender"],
												smtp_helo_ip: argv["search-params-smtp-helo-ip"],
												start: argv["search-params-start"],
												subject: argv["search-params-subject"],
												submissions: argv["search-params-submissions"],
											},
										},
										[],
										["search_params"]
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
						action: argv["action"],
						comment: argv["comment"],
						destination: argv["destination"],
						expected_disposition: argv["expected-disposition"],
						search_params: {
							action_log: argv["search-params-action-log"],
							alert_id: argv["search-params-alert-id"],
							delivery_status: argv["search-params-delivery-status"],
							detections_only: argv["search-params-detections-only"],
							domain: argv["search-params-domain"],
							end: argv["search-params-end"],
							exact_subject: argv["search-params-exact-subject"],
							final_disposition: argv["search-params-final-disposition"],
							message_action: argv["search-params-message-action"],
							message_id: argv["search-params-message-id"],
							metric: argv["search-params-metric"],
							query: argv["search-params-query"],
							recipient: argv["search-params-recipient"],
							sender: argv["search-params-sender"],
							smtp_helo_ip: argv["search-params-smtp-helo-ip"],
							start: argv["search-params-start"],
							subject: argv["search-params-subject"],
							submissions: argv["search-params-submissions"],
						},
					},
					[],
					["search_params"]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
