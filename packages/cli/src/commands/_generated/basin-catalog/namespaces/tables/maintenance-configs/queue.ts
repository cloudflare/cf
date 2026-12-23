import operation from "../../../../_operations/basin-catalog/namespaces/tables/maintenance-configs/queue.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * queue command
 * @generated from apis/overlays/basin-catalog.ts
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
				"$0 basin-catalog namespaces tables maintenance-configs queue <configuration-type>\n\nQueue maintenance for normal polling. This request does not start a run."
			)
			.positional("configuration-type", {
				type: "string",
				description: "Configuration type",
				demandOption: true,
			}),
		{
			"bucket-name": {
				type: "string",
				description: "Specifies the R2 bucket name.",
				demandOption: true,
			},
			namespace: {
				type: "string",
				description: "Namespace",
				demandOption: true,
			},
			"table-name": {
				type: "string",
				description: "Table name",
				demandOption: true,
			},
			"request-id": { type: "string", description: "The request_id field" },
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
	command: "queue <configuration-type>",
	describe: "Queue table maintenance",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "basin-catalog namespaces tables maintenance-configs queue",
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
							command:
								"cf basin-catalog namespaces tables maintenance-configs queue",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"bucket-name": String(argv["bucket-name"] ?? ""),
								namespace: String(argv["namespace"] ?? ""),
								"table-name": String(argv["table-name"] ?? ""),
								"configuration-type": String(argv["configuration-type"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								bucket_name: argv["bucket-name"],
								namespace: argv["namespace"],
								table_name: argv["table-name"],
								configuration_type: argv["configuration-type"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
							namespace: argv["namespace"],
							table_name: argv["table-name"],
							configuration_type: argv["configuration-type"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					request_id: argv["request-id"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command:
							"cf basin-catalog namespaces tables maintenance-configs queue",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"bucket-name": String(argv["bucket-name"] ?? ""),
							namespace: String(argv["namespace"] ?? ""),
							"table-name": String(argv["table-name"] ?? ""),
							"configuration-type": String(argv["configuration-type"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
							namespace: argv["namespace"],
							table_name: argv["table-name"],
							configuration_type: argv["configuration-type"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						bucket_name: argv["bucket-name"],
						namespace: argv["namespace"],
						table_name: argv["table-name"],
						configuration_type: argv["configuration-type"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
