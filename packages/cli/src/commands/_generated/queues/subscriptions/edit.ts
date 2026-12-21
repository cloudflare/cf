import operation from "../../_operations/queues/subscriptions/edit.js";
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
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 queues subscriptions edit <subscription-id>\n\nUpdates an existing Queue event subscription."
			)
			.positional("subscription-id", {
				type: "string",
				description: "A Resource identifier.",
				demandOption: true,
			}),
		{
			"destination-queue-id": {
				type: "string",
				description: "ID of the target queue",
			},
			"destination-type": {
				type: "string",
				description: "Type of destination",
				choices: ["queues.queue"],
			},
			enabled: {
				type: "boolean",
				description: "Whether the subscription is active",
			},
			events: {
				type: "string",
				array: true,
				description: "List of event types this subscription handles",
			},
			name: { type: "string", description: "Name of the subscription" },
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
	).check((argv) => {
		const groupSet = ["destination-queue-id", "destination-type"].some(
			(k) => argv[k] !== undefined
		);
		if (!argv.body && groupSet) {
			const missing = ["destination-queue-id", "destination-type"].filter(
				(k) => argv[k] === undefined
			);
			if (missing.length > 0) {
				throw new Error(
					`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --destination-* flag is set`
				);
			}
		}
		return true;
	});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <subscription-id>",
	describe: "Update Event Subscription",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "queues subscriptions edit",
				classification: {
					safeFlags: ["destination-type", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf queues subscriptions edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/event_subscriptions/subscriptions/${argv["subscription-id"] == null ? "<subscription-id>" : encodeURIComponent(String(argv["subscription-id"]))}`,
						pathParams: {
							"subscription-id": String(argv["subscription-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										destination: {
											queue_id: argv["destination-queue-id"],
											type: argv["destination-type"],
										},
										enabled: argv["enabled"],
										events: argv["events"],
										name: argv["name"],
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
							subscription_id: argv["subscription-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					destination: {
						queue_id: argv["destination-queue-id"],
						type: argv["destination-type"],
					},
					enabled: argv["enabled"],
					events: argv["events"],
					name: argv["name"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						subscription_id: argv["subscription-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
