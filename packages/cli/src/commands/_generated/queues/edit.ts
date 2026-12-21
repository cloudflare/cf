import operation from "../_operations/queues/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/queues.ts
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
				"$0 queues edit <queue-id>\n\nUpdates part of a Queue's configuration."
			)
			.positional("queue-id", {
				type: "string",
				description: "A Resource identifier.",
				demandOption: true,
			}),
		{
			jurisdiction: {
				type: "string",
				description: "The jurisdiction field",
				choices: ["eu", "us", "fedramp"],
			},
			"queue-name": { type: "string", description: "The queue_name field" },
			"settings-delivery-delay": {
				type: "number",
				description:
					"Number of seconds to delay delivery of all messages to consumers.",
			},
			"settings-delivery-paused": {
				type: "boolean",
				description:
					"Indicates if this queue will attempt delivery of messages to any attached consumers.",
			},
			"settings-message-retention-period": {
				type: "number",
				description:
					"Number of seconds to retain unconsumed messages before they expire. The maximum is 86400 seconds (24 hours) on the Workers Free plan.",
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
		.coerce(
			"settings-delivery-delay",
			finiteNumber("--settings-delivery-delay")
		)
		.coerce(
			"settings-message-retention-period",
			finiteNumber("--settings-message-retention-period")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <queue-id>",
	describe: "Update Queue",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "queues edit",
				classification: {
					safeFlags: ["jurisdiction", "settings-delivery-paused", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf queues edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/queues/${argv["queue-id"] == null ? "<queue-id>" : encodeURIComponent(String(argv["queue-id"]))}`,
						pathParams: { "queue-id": String(argv["queue-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										jurisdiction: argv["jurisdiction"],
										queue_name: argv["queue-name"],
										settings: {
											delivery_delay: argv["settings-delivery-delay"],
											delivery_paused: argv["settings-delivery-paused"],
											message_retention_period:
												argv["settings-message-retention-period"],
										},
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
							queue_id: argv["queue-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					jurisdiction: argv["jurisdiction"],
					queue_name: argv["queue-name"],
					settings: {
						delivery_delay: argv["settings-delivery-delay"],
						delivery_paused: argv["settings-delivery-paused"],
						message_retention_period: argv["settings-message-retention-period"],
					},
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						queue_id: argv["queue-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
