import operation from "../../_operations/queues/consumers/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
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
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 queues consumers replace <consumer-id>\n\nReplaces a Queue consumer, or creates it if it does not exist."
			)
			.positional("consumer-id", {
				type: "string",
				description: "A Resource identifier.",
				demandOption: true,
			}),
		{
			"queue-id": {
				type: "string",
				description: "A Resource identifier.",
				demandOption: true,
			},
			"dead-letter-queue": {
				type: "string",
				description: "The dead_letter_queue field",
			},
			"script-name": { type: "string", description: "Name of a Worker" },
			"settings-batch-size": {
				type: "number",
				description: "The maximum number of messages to include in a batch.",
			},
			"settings-max-concurrency": {
				type: "number",
				description:
					"Maximum number of concurrent consumers that may consume from this Queue. Set to `null` to automatically opt in to the platform's maximum (recommended).",
			},
			"settings-max-retries": {
				type: "number",
				description: "The maximum number of retries",
			},
			"settings-max-wait-time-ms": {
				type: "number",
				description:
					"The number of milliseconds to wait for a batch to fill up before attempting to deliver it",
			},
			"settings-retry-delay": {
				type: "number",
				description:
					"The number of seconds to delay before making the message available for another attempt.",
			},
			"settings-visibility-timeout-ms": {
				type: "number",
				description:
					"The number of milliseconds that a message is exclusively leased. After the timeout, the message becomes available for another attempt.",
			},
			type: {
				type: "string",
				description: "The type field",
				choices: ["worker", "http_pull"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for creating or updating a consumer",
			},
		}
	)
		.coerce("settings-batch-size", finiteNumber("--settings-batch-size"))
		.coerce(
			"settings-max-concurrency",
			finiteNumber("--settings-max-concurrency")
		)
		.coerce("settings-max-retries", finiteNumber("--settings-max-retries"))
		.coerce(
			"settings-max-wait-time-ms",
			finiteNumber("--settings-max-wait-time-ms")
		)
		.coerce("settings-retry-delay", finiteNumber("--settings-retry-delay"))
		.coerce(
			"settings-visibility-timeout-ms",
			finiteNumber("--settings-visibility-timeout-ms")
		)
		.conflicts("script-name", ["settings-visibility-timeout-ms"])
		.conflicts("settings-max-concurrency", ["settings-visibility-timeout-ms"])
		.implies("settings-max-concurrency", ["script-name"])
		.conflicts("settings-max-wait-time-ms", ["settings-visibility-timeout-ms"])
		.implies("settings-max-wait-time-ms", ["script-name"])
		.conflicts("settings-visibility-timeout-ms", [
			"script-name",
			"settings-max-concurrency",
			"settings-max-wait-time-ms",
		]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <consumer-id>",
	describe: "Update Queue Consumer",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "queues consumers replace",
				classification: {
					safeFlags: ["type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredEnumField(
							"type",
							"The type field",
							["worker", "http_pull"] as const
						);
					}

					if (argv["type"] === "worker" && argv["script-name"] === undefined) {
						argv["script-name"] = await promptForRequiredField(
							"script-name",
							"Name of a Worker",
							{ question: "Enter value for --script-name" }
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf queues consumers replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/queues/${argv["queue-id"] == null ? "<queue-id>" : encodeURIComponent(String(argv["queue-id"]))}/consumers/${argv["consumer-id"] == null ? "<consumer-id>" : encodeURIComponent(String(argv["consumer-id"]))}`,
						pathParams: {
							"queue-id": String(argv["queue-id"] ?? ""),
							"consumer-id": String(argv["consumer-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										dead_letter_queue: argv["dead-letter-queue"],
										script_name: argv["script-name"],
										settings: {
											batch_size: argv["settings-batch-size"],
											max_concurrency: argv["settings-max-concurrency"],
											max_retries: argv["settings-max-retries"],
											max_wait_time_ms: argv["settings-max-wait-time-ms"],
											retry_delay: argv["settings-retry-delay"],
											visibility_timeout_ms:
												argv["settings-visibility-timeout-ms"],
										},
										type: argv["type"],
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
							consumer_id: argv["consumer-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					dead_letter_queue: argv["dead-letter-queue"],
					script_name: argv["script-name"],
					settings: {
						batch_size: argv["settings-batch-size"],
						max_concurrency: argv["settings-max-concurrency"],
						max_retries: argv["settings-max-retries"],
						max_wait_time_ms: argv["settings-max-wait-time-ms"],
						retry_delay: argv["settings-retry-delay"],
						visibility_timeout_ms: argv["settings-visibility-timeout-ms"],
					},
					type: argv["type"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						queue_id: argv["queue-id"],
						consumer_id: argv["consumer-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
