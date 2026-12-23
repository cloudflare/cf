import operation from "../_operations/connector-interrupts/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/connector-interrupts.ts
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
				"$0 connector-interrupts create <connector-id>\n\nCreates an interrupt for a Magic WAN Connector."
			)
			.positional("connector-id", {
				type: "string",
				description: "Connector ID",
				demandOption: true,
			}),
		{
			"reboot-purge": {
				type: "boolean",
				description: "Purge connector state.",
				defaultDescription: "false",
			},
			"restart-purge": {
				type: "boolean",
				description: "Purge connector state.",
				defaultDescription: "false",
			},
			"shutdown-purge": {
				type: "boolean",
				description: "Purge connector state.",
				defaultDescription: "false",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Interrupt action for a connector.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <connector-id>",
	describe: "Create Interrupt",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "connector-interrupts create",
				classification: {
					safeFlags: [
						"reboot-purge",
						"restart-purge",
						"shutdown-purge",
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
							command: "cf connector-interrupts create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"connector-id": String(argv["connector-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								connector_id: argv["connector-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							connector_id: argv["connector-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					reboot: {
						purge: argv["reboot-purge"],
					},
					restart: {
						purge: argv["restart-purge"],
					},
					shutdown: {
						purge: argv["shutdown-purge"],
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf connector-interrupts create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "connector-id": String(argv["connector-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							connector_id: argv["connector-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						connector_id: argv["connector-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
