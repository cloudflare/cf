import operation from "../_operations/connectors/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/connectors.ts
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
				"$0 connectors update <connector-id>\n\nUpdates properties of a Magic WAN Connector. May be used to re-provision a license key."
			)
			.positional("connector-id", {
				type: "string",
				description: "Connector ID",
				demandOption: true,
			}),
		{
			activated: { type: "boolean", description: "The activated field" },
			"interrupt-window-days-of-week": {
				type: "string",
				array: true,
				description:
					"Allowed days of the week for upgrades. Default is all days.",
			},
			"interrupt-window-duration-hours": {
				type: "number",
				description: "The interrupt_window_duration_hours field",
			},
			"interrupt-window-embargo-dates": {
				type: "string",
				array: true,
				description: "List of dates (YYYY-MM-DD) when upgrades are blocked.",
			},
			"interrupt-window-hour-of-day": {
				type: "number",
				description: "The interrupt_window_hour_of_day field",
			},
			notes: { type: "string", description: "The notes field" },
			timezone: { type: "string", description: "The timezone field" },
			"provision-license": {
				type: "boolean",
				description: "When true, regenerate license key for the connector.",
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
		.coerce(
			"interrupt-window-duration-hours",
			finiteNumber("--interrupt-window-duration-hours")
		)
		.coerce(
			"interrupt-window-hour-of-day",
			finiteNumber("--interrupt-window-hour-of-day")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <connector-id>",
	describe: "Update Connector",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "connectors update",
				classification: {
					safeFlags: ["activated", "provision-license", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf connectors update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/connectors/${argv["connector-id"] == null ? "<connector-id>" : encodeURIComponent(String(argv["connector-id"]))}`,
						pathParams: { "connector-id": String(argv["connector-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										activated: argv["activated"],
										interrupt_window_days_of_week:
											argv["interrupt-window-days-of-week"],
										interrupt_window_duration_hours:
											argv["interrupt-window-duration-hours"],
										interrupt_window_embargo_dates:
											argv["interrupt-window-embargo-dates"],
										interrupt_window_hour_of_day:
											argv["interrupt-window-hour-of-day"],
										notes: argv["notes"],
										timezone: argv["timezone"],
										provision_license: argv["provision-license"],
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
							connector_id: argv["connector-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					activated: argv["activated"],
					interrupt_window_days_of_week: argv["interrupt-window-days-of-week"],
					interrupt_window_duration_hours:
						argv["interrupt-window-duration-hours"],
					interrupt_window_embargo_dates:
						argv["interrupt-window-embargo-dates"],
					interrupt_window_hour_of_day: argv["interrupt-window-hour-of-day"],
					notes: argv["notes"],
					timezone: argv["timezone"],
					provision_license: argv["provision-license"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						connector_id: argv["connector-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
