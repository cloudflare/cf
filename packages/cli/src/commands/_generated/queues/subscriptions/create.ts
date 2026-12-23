import operation from "../../_operations/queues/subscriptions/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/queues.ts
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
			"$0 queues subscriptions create\n\nCreates an event subscription for a Queue."
		),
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
			"source-type": {
				type: "string",
				description:
					"Variant descriptions:\n- `images`, `kv`, `r2`, `superSlurper`, `vectorize`, `workersAi.model`, `workersBuilds.worker`, `workers.script`, `workflows.workflow`: Type of source",
				choices: [
					"browserRun",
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
			},
			"source-model-name": {
				type: "string",
				description: "Name of the Workers AI model",
			},
			"source-worker-name": {
				type: "string",
				description: "Name of the worker",
			},
			"source-script-tag": {
				type: "string",
				description: "Tag of the Worker script",
			},
			"source-workflow-name": {
				type: "string",
				description: "Name of the workflow",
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
		.conflicts("source-model-name", [
			"source-worker-name",
			"source-script-tag",
			"source-workflow-name",
		])
		.conflicts("source-worker-name", [
			"source-model-name",
			"source-script-tag",
			"source-workflow-name",
		])
		.conflicts("source-script-tag", [
			"source-model-name",
			"source-worker-name",
			"source-workflow-name",
		])
		.conflicts("source-workflow-name", [
			"source-model-name",
			"source-worker-name",
			"source-script-tag",
		])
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
							command: "cf queues subscriptions create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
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
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf queues subscriptions create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
