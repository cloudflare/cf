import operation from "../../_operations/email-security/domains/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 email-security domains update <domain-id>\n\nReplaces all mutable fields of a protected email domain in a single atomic operation. Unlike PATCH, all non-computed fields are required."
			)
			.positional("domain-id", {
				type: "string",
				description: "Domain identifier.",
				demandOption: true,
			}),
		{
			"allowed-delivery-modes": {
				type: "string",
				array: true,
				description: "Delivery modes to onboard the domain through.",
			},
			"drop-dispositions": {
				type: "string",
				array: true,
				description:
					'Dispositions to drop instead of delivering, e.g. `["MALICIOUS", "SPAM"]`.',
			},
			folder: {
				type: "string",
				description: "The mailbox folder to scan, for API-scanning domains.",
				choices: ["AllItems", "Inbox"],
			},
			"integration-id": {
				type: "string",
				description:
					"Identifier of the CASB integration that authorizes this domain. The integration also enables API scanning, post-delivery actions, and directory sync.",
			},
			"ip-restrictions": {
				type: "string",
				array: true,
				description:
					"Source IP ranges mail is accepted from. Any other source is rejected.",
			},
			"lookback-hops": {
				type: "number",
				description:
					"Number of hops to trace back through received headers when reconstructing the original message (1-20).",
			},
			regions: {
				type: "string",
				array: true,
				description:
					'Regions that process messages for this domain, e.g. `["GLOBAL"]` or `["US"]`.',
			},
			"require-tls-inbound": {
				type: "boolean",
				description: "Require TLS on inbound connections.",
			},
			"require-tls-outbound": {
				type: "boolean",
				description: "Require TLS on outbound connections.",
			},
			transport: {
				type: "string",
				description:
					"The mail transport hostname for MX/Inline delivery — the MX record Cloudflare delivers email to (e.g. `mx.example.com`).",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for replacing an email domain. The `domain` field is intentionally absent — the domain name is immutable after creation. ",
			},
		}
	).coerce("lookback-hops", finiteNumber("--lookback-hops"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <domain-id>",
	describe: "Replace an email domain",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security domains update",
				classification: {
					safeFlags: [
						"folder",
						"require-tls-inbound",
						"require-tls-outbound",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["allowed-delivery-modes"] === undefined) {
						throw new Error(
							"--allowed-delivery-modes is required (or pass --body with this field set)."
						);
					}
					if (argv["drop-dispositions"] === undefined) {
						throw new Error(
							"--drop-dispositions is required (or pass --body with this field set)."
						);
					}
					if (argv["ip-restrictions"] === undefined) {
						throw new Error(
							"--ip-restrictions is required (or pass --body with this field set)."
						);
					}
					if (argv["regions"] === undefined) {
						throw new Error(
							"--regions is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-security domains update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email-security/settings/domains/${argv["domain-id"] == null ? "<domain-id>" : encodeURIComponent(String(argv["domain-id"]))}`,
						pathParams: { "domain-id": String(argv["domain-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										allowed_delivery_modes: argv["allowed-delivery-modes"],
										drop_dispositions: argv["drop-dispositions"],
										folder: argv["folder"],
										integration_id: argv["integration-id"],
										ip_restrictions: argv["ip-restrictions"],
										lookback_hops: argv["lookback-hops"],
										regions: argv["regions"],
										require_tls_inbound: argv["require-tls-inbound"],
										require_tls_outbound: argv["require-tls-outbound"],
										transport: argv["transport"],
									}),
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							domain_id: argv["domain-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					allowed_delivery_modes: argv["allowed-delivery-modes"],
					drop_dispositions: argv["drop-dispositions"],
					folder: argv["folder"],
					integration_id: argv["integration-id"],
					ip_restrictions: argv["ip-restrictions"],
					lookback_hops: argv["lookback-hops"],
					regions: argv["regions"],
					require_tls_inbound: argv["require-tls-inbound"],
					require_tls_outbound: argv["require-tls-outbound"],
					transport: argv["transport"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						domain_id: argv["domain-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
