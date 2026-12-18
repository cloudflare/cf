import operation from "../../../_operations/o11y/issues/automations/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/o11y.ts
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 o11y issues automations update <automationId>\n\nReplace an issue automation configuration."
			)
			.positional("automation-id", {
				type: "string",
				description: "AutomationId",
				demandOption: true,
			}),
		{
			"after-inactivity-seconds": {
				type: "number",
				description: "The afterInactivitySeconds field",
			},
			"after-occurrences": {
				type: "number",
				description: "The afterOccurrences field",
			},
			enabled: { type: "boolean", description: "The enabled field" },
			name: { type: "string", description: "The name field" },
			"policy-id": { type: "string", description: "The policyId field" },
			service: { type: "string", description: "The service field" },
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
			"after-inactivity-seconds",
			finiteNumber("--after-inactivity-seconds")
		)
		.coerce("after-occurrences", finiteNumber("--after-occurrences"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <automationId>",
	describe: "Update an issue automation",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y issues automations update",
				classification: {
					safeFlags: ["enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["policy-id"] === undefined) {
						argv["policy-id"] = await promptForRequiredField(
							"policy-id",
							"The policyId field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y issues automations update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workers/observability/issues/automations/${argv["automation-id"] == null ? "<automation-id>" : encodeURIComponent(String(argv["automation-id"]))}`,
						pathParams: {
							"automation-id": String(argv["automation-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										afterInactivitySeconds: argv["after-inactivity-seconds"],
										afterOccurrences: argv["after-occurrences"],
										enabled: argv["enabled"],
										name: argv["name"],
										policyId: argv["policy-id"],
										service: argv["service"],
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
							automationId: argv["automation-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					afterInactivitySeconds: argv["after-inactivity-seconds"],
					afterOccurrences: argv["after-occurrences"],
					enabled: argv["enabled"],
					name: argv["name"],
					policyId: argv["policy-id"],
					service: argv["service"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						automationId: argv["automation-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
