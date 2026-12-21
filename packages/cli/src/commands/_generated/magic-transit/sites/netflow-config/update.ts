import operation from "../../../_operations/magic-transit/sites/netflow-config/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/magic-transit.ts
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
				"$0 magic-transit sites netflow-config update <site-id>\n\nUpdates NetFlow configuration for a site (partial update)."
			)
			.positional("site-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			"active-timeout": {
				type: "number",
				description: "Timeout in seconds for active flows.",
			},
			"collector-ip": {
				type: "string",
				description: "IPv4 address of the NetFlow collector.",
			},
			"collector-port": {
				type: "number",
				description: "UDP port of the NetFlow collector.",
			},
			"inactive-timeout": {
				type: "number",
				description: "Timeout in seconds for inactive flows.",
			},
			"sampling-rate": {
				type: "number",
				description: "Sampling rate for NetFlow records (1 = every packet).",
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
		.coerce("active-timeout", finiteNumber("--active-timeout"))
		.coerce("collector-port", finiteNumber("--collector-port"))
		.coerce("inactive-timeout", finiteNumber("--inactive-timeout"))
		.coerce("sampling-rate", finiteNumber("--sampling-rate"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <site-id>",
	describe: "Update NetFlow Configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit sites netflow-config update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit sites netflow-config update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/sites/${argv["site-id"] == null ? "<site-id>" : encodeURIComponent(String(argv["site-id"]))}/netflow_config`,
						pathParams: { "site-id": String(argv["site-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										active_timeout: argv["active-timeout"],
										collector_ip: argv["collector-ip"],
										collector_port: argv["collector-port"],
										inactive_timeout: argv["inactive-timeout"],
										sampling_rate: argv["sampling-rate"],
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
							site_id: argv["site-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					active_timeout: argv["active-timeout"],
					collector_ip: argv["collector-ip"],
					collector_port: argv["collector-port"],
					inactive_timeout: argv["inactive-timeout"],
					sampling_rate: argv["sampling-rate"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						site_id: argv["site-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
