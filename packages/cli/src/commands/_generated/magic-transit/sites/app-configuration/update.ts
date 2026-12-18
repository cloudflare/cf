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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 magic-transit sites app-configuration update <app-config-id>\n\nUpdates an App Config for a site"
		)
		.positional("app-config-id", {
			type: "string",
			description: "Identifier",
			demandOption: true,
		})
		.option("site-id", {
			type: "string",
			description: "Identifier",
			demandOption: true,
		})
		.option("account-app-id", {
			type: "string",
			description: "Magic account app ID.",
		})
		.option("breakout", {
			type: "boolean",
			description:
				"Whether to breakout traffic to the app's endpoints directly. Null preserves default behavior.",
		})
		.option("managed-app-id", {
			type: "string",
			description: "Managed app ID.",
		})
		.option("preferred-wans", {
			type: "string",
			array: true,
			description:
				"WAN interfaces to prefer over default WANs, highest-priority first. Can only be specified for breakout rules (breakout must be true).",
		})
		.option("priority", {
			type: "number",
			description:
				"Priority of traffic. 0 is default, anything greater is prioritized. (Currently only 0 and 1 are supported)",
		})
		.coerce("priority", finiteNumber("--priority"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								site_id: argv["site-id"],
								app_config_id: argv["app-config-id"],
							},
							{
								command: "cf magic-transit sites app-configuration update",
								path: "/accounts/{account_id}/magic/sites/{site_id}/app_configs/{app_config_id}",
								pathParams: {
									site_id: "site-id",
									app_config_id: "app-config-id",
								},
							}
						);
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
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							site_id: argv["site-id"],
							app_config_id: argv["app-config-id"],
						},
						{
							command: "cf magic-transit sites app-configuration update",
							path: "/accounts/{account_id}/magic/sites/{site_id}/app_configs/{app_config_id}",
							pathParams: {
								site_id: "site-id",
								app_config_id: "app-config-id",
							},
						}
					);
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
