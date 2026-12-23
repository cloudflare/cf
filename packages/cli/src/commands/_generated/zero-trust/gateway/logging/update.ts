import operation from "../../../_operations/zero-trust/gateway/logging/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust gateway logging update\n\nUpdate logging settings for the current Zero Trust account."
		),
		{
			"redact-pii": {
				type: "boolean",
				description:
					"Indicate whether to redact personally identifiable information from activity logging (PII fields include source IP, user email, user ID, device ID, URL, referrer, and user agent).",
				defaultDescription: "false",
			},
			"settings-by-rule-type-dns-log-all": {
				type: "boolean",
				description: "Specify whether to log all requests to this service.",
				defaultDescription: "false",
			},
			"settings-by-rule-type-dns-log-blocks": {
				type: "boolean",
				description:
					"Specify whether to log only blocking requests to this service.",
				defaultDescription: "false",
			},
			"settings-by-rule-type-http-log-all": {
				type: "boolean",
				description: "Specify whether to log all requests to this service.",
				defaultDescription: "false",
			},
			"settings-by-rule-type-http-log-blocks": {
				type: "boolean",
				description:
					"Specify whether to log only blocking requests to this service.",
				defaultDescription: "false",
			},
			"settings-by-rule-type-l4-log-all": {
				type: "boolean",
				description: "Specify whether to log all requests to this service.",
				defaultDescription: "false",
			},
			"settings-by-rule-type-l4-log-blocks": {
				type: "boolean",
				description:
					"Specify whether to log only blocking requests to this service.",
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
	command: "update",
	describe: "Update Zero Trust account logging settings",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust gateway logging update",
				classification: {
					safeFlags: [
						"redact-pii",
						"settings-by-rule-type-dns-log-all",
						"settings-by-rule-type-dns-log-blocks",
						"settings-by-rule-type-http-log-all",
						"settings-by-rule-type-http-log-blocks",
						"settings-by-rule-type-l4-log-all",
						"settings-by-rule-type-l4-log-blocks",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							command: "cf zero-trust gateway logging update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					redact_pii: argv["redact-pii"],
					settings_by_rule_type: {
						dns: {
							log_all: argv["settings-by-rule-type-dns-log-all"],
							log_blocks: argv["settings-by-rule-type-dns-log-blocks"],
						},
						http: {
							log_all: argv["settings-by-rule-type-http-log-all"],
							log_blocks: argv["settings-by-rule-type-http-log-blocks"],
						},
						l4: {
							log_all: argv["settings-by-rule-type-l4-log-all"],
							log_blocks: argv["settings-by-rule-type-l4-log-blocks"],
						},
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust gateway logging update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
