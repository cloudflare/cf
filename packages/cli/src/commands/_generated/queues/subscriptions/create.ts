import operation from "../../_operations/queues/subscriptions/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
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
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 queues subscriptions create\n\nCreates an event subscription for a Queue."
		)
		.option("destination-queue-id", {
			type: "string",
			description: "ID of the target queue",
		})
		.option("destination-type", {
			type: "string",
			description: "Type of destination",
			choices: ["queues.queue"],
		})
		.option("enabled", {
			type: "boolean",
			description: "Whether the subscription is active",
		})
		.option("events", {
			type: "string",
			array: true,
			description: "List of event types this subscription handles",
		})
		.option("name", { type: "string", description: "Name of the subscription" })
		.option("source-type", {
			type: "string",
			description: "Type of source",
			choices: [
				"images",
				"kv",
				"r2",
				"superSlurper",
				"vectorize",
				"workersAi.model",
				"workersBuilds.worker",
				"workers.script",
				"workflows.workflow",
			],
		})
		.option("source-model-name", {
			type: "string",
			description: "Name of the Workers AI model",
		})
		.option("source-worker-name", {
			type: "string",
			description: "Name of the worker",
		})
		.option("source-script-tag", {
			type: "string",
			description: "Tag of the Worker script",
		})
		.option("source-workflow-name", {
			type: "string",
			description: "Name of the workflow",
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
		.check((argv) => {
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
	command: "create",
	describe: "Create Event Subscription",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "queues subscriptions create",
				classification: {
					safeFlags: ["destination-type", "enabled", "source-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf queues subscriptions create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/event_subscriptions/subscriptions`,
						pathParams: {},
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
										source: {
											type: argv["source-type"],
											model_name: argv["source-model-name"],
											worker_name: argv["source-worker-name"],
											script_tag: argv["source-script-tag"],
											workflow_name: argv["source-workflow-name"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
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
					source: {
						type: argv["source-type"],
						model_name: argv["source-model-name"],
						worker_name: argv["source-worker-name"],
						script_tag: argv["source-script-tag"],
						workflow_name: argv["source-workflow-name"],
					},
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
