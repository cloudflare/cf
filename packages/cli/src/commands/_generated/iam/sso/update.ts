import operation from "../../_operations/iam/sso/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/iam.ts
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
				"$0 iam sso update <sso-connector-id>\n\nUpdates the state or configuration of an SSO connector."
			)
			.positional("sso-connector-id", {
				type: "string",
				description: "SSO Connector identifier tag.",
				demandOption: true,
			}),
		{
			enabled: { type: "boolean", description: "SSO Connector enabled state" },
			"use-fedramp-language": {
				type: "boolean",
				description:
					"Controls the display of FedRAMP language to the user during SSO login",
				defaultDescription: "false",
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <sso-connector-id>",
	describe: "Update SSO connector state",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "iam sso update",
				classification: {
					safeFlags: ["enabled", "use-fedramp-language", "dry-run"],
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
							command: "cf iam sso update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"sso-connector-id": String(argv["sso-connector-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								sso_connector_id: argv["sso-connector-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							sso_connector_id: argv["sso-connector-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					use_fedramp_language: argv["use-fedramp-language"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf iam sso update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"sso-connector-id": String(argv["sso-connector-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							sso_connector_id: argv["sso-connector-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						sso_connector_id: argv["sso-connector-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
