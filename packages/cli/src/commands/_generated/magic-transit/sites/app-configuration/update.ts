import operation from "../../../_operations/magic-transit/sites/app-configuration/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/magic-transit.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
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
				"$0 magic-transit sites app-configuration update <app-config-id>\n\nUpdates an App Config for a site"
			)
			.positional("app-config-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			"site-id": {
				type: "string",
				description: "Identifier",
				demandOption: true,
			},
			"account-app-id": {
				type: "string",
				description: "Magic account app ID.",
			},
			breakout: {
				type: "boolean",
				description:
					"Whether to breakout traffic to the app's endpoints directly. Null preserves default behavior.",
			},
			"managed-app-id": { type: "string", description: "Managed app ID." },
			"preferred-wans": {
				type: "string",
				array: true,
				description:
					"WAN interfaces to prefer over default WANs, highest-priority first. Can only be specified for breakout rules (breakout must be true).",
			},
			priority: {
				type: "number",
				description:
					"Priority of traffic. 0 is default, anything greater is prioritized. (Currently only 0 and 1 are supported)",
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
	).coerce("priority", finiteNumber("--priority"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <app-config-id>",
	describe: "Update an App Config",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit sites app-configuration update",
				classification: {
					safeFlags: ["breakout", "dry-run"],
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
							command: "cf magic-transit sites app-configuration update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"site-id": String(argv["site-id"] ?? ""),
								"app-config-id": String(argv["app-config-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								site_id: argv["site-id"],
								app_config_id: argv["app-config-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							site_id: argv["site-id"],
							app_config_id: argv["app-config-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					account_app_id: argv["account-app-id"],
					breakout: argv["breakout"],
					managed_app_id: argv["managed-app-id"],
					preferred_wans: argv["preferred-wans"],
					priority: argv["priority"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf magic-transit sites app-configuration update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"site-id": String(argv["site-id"] ?? ""),
							"app-config-id": String(argv["app-config-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							site_id: argv["site-id"],
							app_config_id: argv["app-config-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						site_id: argv["site-id"],
						app_config_id: argv["app-config-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
