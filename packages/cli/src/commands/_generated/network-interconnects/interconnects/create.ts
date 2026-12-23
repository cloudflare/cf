import operation from "../../_operations/network-interconnects/interconnects/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/network-interconnects.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 network-interconnects interconnects create\n\nCreates a new network interconnect for connecting Cloudflare's network to external networks. Interconnects provide dedicated bandwidth and reduced latency for traffic exchange."
		),
		{
			account: { type: "string", description: "The account field" },
			type: { type: "string", description: "The type field" },
			"slot-id": { type: "string", description: "The slot_id field" },
			speed: { type: "string", description: "The speed field" },
			bandwidth: {
				type: "string",
				description:
					"Bandwidth structure as visible through the customer-facing API.",
				choices: [
					"50M",
					"100M",
					"200M",
					"300M",
					"400M",
					"500M",
					"1G",
					"2G",
					"5G",
					"10G",
					"20G",
					"50G",
				],
			},
			"pairing-key": {
				type: "string",
				description: "Pairing key provided by GCP",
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
		.conflicts("slot-id", ["bandwidth", "pairing-key"])
		.conflicts("speed", ["bandwidth", "pairing-key"])
		.implies("speed", ["slot-id"])
		.conflicts("bandwidth", ["slot-id", "speed"])
		.implies("bandwidth", ["pairing-key"])
		.conflicts("pairing-key", ["slot-id", "speed"])
		.implies("pairing-key", ["bandwidth"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a new interconnect",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "network-interconnects interconnects create",
				classification: {
					safeFlags: ["bandwidth", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["account"] === undefined) {
						argv["account"] = await promptForRequiredField(
							"account",
							"The account field"
						);
					}
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredField(
							"type",
							"The type field"
						);
					}
				};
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
							command: "cf network-interconnects interconnects create",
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
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					account: argv["account"],
					type: argv["type"],
					slot_id: argv["slot-id"],
					speed: argv["speed"],
					bandwidth: argv["bandwidth"],
					pairing_key: argv["pairing-key"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf network-interconnects interconnects create",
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
