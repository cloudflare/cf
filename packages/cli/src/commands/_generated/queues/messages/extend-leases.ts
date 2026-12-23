import operation from "../../_operations/queues/messages/extend-leases.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * extend-leases command
 * @generated from apis/overlays/queues.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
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
				"$0 queues messages extend-leases <queue-id>\n\nExtends message leases without incrementing the messages' `attempts` counters. Each message receives a new lease identifier."
			)
			.positional("queue-id", {
				type: "string",
				description: "A Resource identifier.",
				demandOption: true,
			}),
		{
			extend: {
				type: "string",
				description:
					'The extend field. Provide as a JSON array of objects. Shape: [{"lease_id"?: string}]. ? marks optional keys.',
			},
			"visibility-timeout-ms": {
				type: "number",
				description:
					"The number of milliseconds that a message is exclusively leased. After the timeout, the message becomes available for another attempt.",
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
	).coerce("visibility-timeout-ms", finiteNumber("--visibility-timeout-ms"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "extend-leases <queue-id>",
	describe: "Extend Message Leases",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "queues messages extend-leases",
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
							command: "cf queues messages extend-leases",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "queue-id": String(argv["queue-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								queue_id: argv["queue-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							queue_id: argv["queue-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					extend: parseObjectArray(argv["extend"], "extend"),
					visibility_timeout_ms: argv["visibility-timeout-ms"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf queues messages extend-leases",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "queue-id": String(argv["queue-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							queue_id: argv["queue-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						queue_id: argv["queue-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
