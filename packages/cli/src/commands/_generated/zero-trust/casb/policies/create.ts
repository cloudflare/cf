import operation from "../../../_operations/zero-trust/casb/policies/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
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
			"$0 zero-trust casb policies create\n\nCreates a new policy configuration that defines automated actions to be executed when security findings are detected. A policy can include multiple remediation and/or webhook actions that will be triggered automatically."
		),
		{
			"actions-remediation-types": {
				type: "string",
				description:
					'Remediation actions to execute (at most one). Provide as a JSON array of objects. Shape: [{"remediation_type_id": string}].',
			},
			"actions-webhook-configs": {
				type: "string",
				description:
					'Webhook actions to execute. Provide as a JSON array of objects. Shape: [{"webhook_config_id": string}].',
			},
			"applies-to-all-integrations": {
				type: "boolean",
				description:
					"When true, the policy applies to all integrations for the account. When false, integration_ids must be provided.",
			},
			description: {
				type: "string",
				description: "Optional description of what this policy does.",
			},
			"display-name": {
				type: "string",
				description: "Display name for the policy configuration.",
			},
			enabled: {
				type: "boolean",
				description: "Boolean specifying if the policy is enabled or disabled.",
			},
			"finding-type-id": {
				type: "string",
				description:
					"The finding type this policy is associated with. All remediation actions must match this finding type.",
			},
			"integration-ids": {
				type: "string",
				array: true,
				description:
					"The integrations this policy applies to. Required when applies_to_all_integrations is false.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for creating a new policy configuration.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a new policy configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb policies create",
				classification: {
					safeFlags: ["applies-to-all-integrations", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["applies-to-all-integrations"] === undefined) {
						throw new Error(
							"--applies-to-all-integrations is required (or pass --body with this field set)."
						);
					}
					if (argv["display-name"] === undefined) {
						argv["display-name"] = await promptForRequiredField(
							"display-name",
							"Display name for the policy configuration."
						);
					}
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["finding-type-id"] === undefined) {
						argv["finding-type-id"] = await promptForRequiredField(
							"finding-type-id",
							"The finding type this policy is associated with. All remediation actions must match this finding type."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust casb policies create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/data-security/posture/policies`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											actions: {
												remediation_types: parseObjectArray(
													argv["actions-remediation-types"],
													"actions-remediation-types"
												),
												webhook_configs: parseObjectArray(
													argv["actions-webhook-configs"],
													"actions-webhook-configs"
												),
											},
											applies_to_all_integrations:
												argv["applies-to-all-integrations"],
											description: argv["description"],
											display_name: argv["display-name"],
											enabled: argv["enabled"],
											finding_type_id: argv["finding-type-id"],
											integration_ids: argv["integration-ids"],
										},
										[],
										["actions"]
									),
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						actions: {
							remediation_types: parseObjectArray(
								argv["actions-remediation-types"],
								"actions-remediation-types"
							),
							webhook_configs: parseObjectArray(
								argv["actions-webhook-configs"],
								"actions-webhook-configs"
							),
						},
						applies_to_all_integrations: argv["applies-to-all-integrations"],
						description: argv["description"],
						display_name: argv["display-name"],
						enabled: argv["enabled"],
						finding_type_id: argv["finding-type-id"],
						integration_ids: argv["integration-ids"],
					},
					[],
					["actions"]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
