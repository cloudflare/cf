import operation from "../../_operations/accounts/subscriptions/create-cancel-reason.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create-cancel-reason command
 * @generated from apis/overlays/accounts.ts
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
		yargs
			.usage(
				"$0 accounts subscriptions create-cancel-reason <subscription-identifier>\n\nRecords a cancellation reason for an account subscription."
			)
			.positional("subscription-identifier", {
				type: "string",
				description: "Subscription identifier tag.",
				demandOption: true,
			}),
		{
			other: {
				type: "string",
				description: "Additional cancellation details.",
			},
			"reason-code": {
				type: "string",
				array: true,
				description: "The cancellation reason codes.",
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
	command: "create-cancel-reason <subscription-identifier>",
	describe: "Create Cancel Reason",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "accounts subscriptions create-cancel-reason",
				classification: {
					safeFlags: ["dry-run"],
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
							command: "cf accounts subscriptions create-cancel-reason",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"subscription-identifier": String(
									argv["subscription-identifier"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								subscription_identifier: argv["subscription-identifier"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							subscription_identifier: argv["subscription-identifier"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					other: argv["other"],
					reason_code: argv["reason-code"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf accounts subscriptions create-cancel-reason",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"subscription-identifier": String(
								argv["subscription-identifier"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							subscription_identifier: argv["subscription-identifier"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						subscription_identifier: argv["subscription-identifier"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
