import operation from "../../../_operations/zero-trust/casb/finding-types/create.js";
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
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust casb finding-types create\n\nCreate a new custom finding type with policy definition."
		),
		{
			"applies-to-all-integrations": {
				type: "boolean",
				description:
					"When true, this finding type applies to every current and future integration of the vendor.",
			},
			"asset-class": {
				type: "string",
				description:
					"Asset class this finding type applies to (PascalCase, e.g. GoogleWorkspaceFile)",
			},
			"asset-vendor": {
				type: "string",
				description: "Vendors whose assets a finding type can evaluate.",
				choices: [
					"ANTHROPIC",
					"AWS",
					"BITBUCKET",
					"BOX",
					"CONFLUENCE",
					"DROPBOX",
					"GITHUB",
					"GOOGLE_CLOUD_PLATFORM",
					"GOOGLE_WORKSPACE",
					"JIRA",
					"MICROSOFT",
					"OPENAI",
					"SALESFORCE",
					"SERVICENOW",
					"SLACK",
					"ZOOM",
				],
			},
			description: {
				type: "string",
				description:
					"Human-readable description of the finding type. Cannot be empty. Maximum 4096 characters.",
			},
			expression: {
				type: "string",
				description:
					"Rego expression body for the policy. `package cloudflare.casb.custom` and `import rego.v1` are added automatically. Do not include package or import declarations. This field cannot be changed after creation. Maximum 4096 characters.",
			},
			"integration-ids": {
				type: "string",
				array: true,
				description:
					"Required and non-empty when applies_to_all_integrations is false; omit when it is true.",
			},
			name: {
				type: "string",
				description:
					"Human-readable name for the finding type. Maximum 256 characters.",
			},
			severity: {
				type: "string",
				description: "The severity level of a finding.",
				choices: ["Critical", "High", "Medium", "Low"],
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
	command: "create",
	describe: "Create a custom finding type",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb finding-types create",
				classification: {
					safeFlags: [
						"applies-to-all-integrations",
						"asset-vendor",
						"severity",
						"dry-run",
					],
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
					if (argv["asset-class"] === undefined) {
						argv["asset-class"] = await promptForRequiredField(
							"asset-class",
							"Asset class this finding type applies to (PascalCase, e.g. GoogleWorkspaceFile)"
						);
					}
					if (argv["asset-vendor"] === undefined) {
						argv["asset-vendor"] = await promptForRequiredEnumField(
							"asset-vendor",
							"Vendors whose assets a finding type can evaluate.",
							[
								"ANTHROPIC",
								"AWS",
								"BITBUCKET",
								"BOX",
								"CONFLUENCE",
								"DROPBOX",
								"GITHUB",
								"GOOGLE_CLOUD_PLATFORM",
								"GOOGLE_WORKSPACE",
								"JIRA",
								"MICROSOFT",
								"OPENAI",
								"SALESFORCE",
								"SERVICENOW",
								"SLACK",
								"ZOOM",
							] as const
						);
					}
					if (argv["description"] === undefined) {
						argv["description"] = await promptForRequiredField(
							"description",
							"Human-readable description of the finding type. Cannot be empty. Maximum 4096 characters."
						);
					}
					if (argv["expression"] === undefined) {
						argv["expression"] = await promptForRequiredField(
							"expression",
							"Rego expression body for the policy. \`package cloudflare.casb.custom\` and \`import rego.v1\` are added automatically. Do not include package or import declarations. This field cannot be changed after creation. Maximum 4096 characters."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Human-readable name for the finding type. Maximum 256 characters."
						);
					}
					if (argv["severity"] === undefined) {
						argv["severity"] = await promptForRequiredEnumField(
							"severity",
							"The severity level of a finding.",
							["Critical", "High", "Medium", "Low"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust casb finding-types create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/data-security/posture/finding_types`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										applies_to_all_integrations:
											argv["applies-to-all-integrations"],
										asset_class: argv["asset-class"],
										asset_vendor: argv["asset-vendor"],
										description: argv["description"],
										expression: argv["expression"],
										integration_ids: argv["integration-ids"],
										name: argv["name"],
										severity: argv["severity"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					applies_to_all_integrations: argv["applies-to-all-integrations"],
					asset_class: argv["asset-class"],
					asset_vendor: argv["asset-vendor"],
					description: argv["description"],
					expression: argv["expression"],
					integration_ids: argv["integration-ids"],
					name: argv["name"],
					severity: argv["severity"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
