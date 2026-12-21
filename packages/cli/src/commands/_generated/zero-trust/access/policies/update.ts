import operation from "../../../_operations/zero-trust/access/policies/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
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
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust access policies update <policy-id>\n\nUpdates a Access reusable policy."
			)
			.positional("policy-id", {
				type: "string",
				description: "The UUID of the policy",
				demandOption: true,
			}),
		{
			"approval-groups": {
				type: "string",
				description:
					'Administrators who can approve a temporary authentication request. Provide as a JSON array of objects. Shape: [{"approvals_needed": number, "email_addresses"?: [string], "email_list_uuid"?: string}]. ? marks optional keys.',
			},
			"approval-required": {
				type: "boolean",
				description:
					"Requires the user to request access from an administrator at the start of each session.",
			},
			"connection-rules-rdp-allowed-clipboard-local-to-remote-formats": {
				type: "string",
				array: true,
				description:
					"Clipboard formats allowed when copying from local machine to remote RDP session.",
			},
			"connection-rules-rdp-allowed-clipboard-remote-to-local-formats": {
				type: "string",
				array: true,
				description:
					"Clipboard formats allowed when copying from remote RDP session to local machine.",
			},
			"isolation-required": {
				type: "boolean",
				description:
					"Require this application to be served in an isolated browser for users matching this policy. 'Client Web Isolation' must be on for the account in order to use this feature.",
			},
			"mfa-config-allowed-authenticators": {
				type: "string",
				array: true,
				description: "Lists the MFA methods that users can authenticate with.",
			},
			"mfa-config-mfa-disabled": {
				type: "boolean",
				description:
					"Indicates whether to disable MFA for this resource. This option is available at the application and policy level.",
			},
			"mfa-config-session-duration": {
				type: "string",
				description:
					"Defines the duration of an MFA session. Must be in minutes (m) or hours (h). Minimum: 0m. Maximum: 720h (30 days). Examples:`5m` or `24h`.",
			},
			"purpose-justification-prompt": {
				type: "string",
				description:
					"A custom message that will appear on the purpose justification screen.",
			},
			"purpose-justification-required": {
				type: "boolean",
				description:
					"Require users to enter a justification when they log in to the application.",
			},
			"session-duration": {
				type: "string",
				description:
					"The amount of time that tokens issued for the application will be valid. Must be in the format `300ms` or `2h45m`. Valid time units are: ns, us (or µs), ms, s, m, h.",
			},
			decision: {
				type: "string",
				description:
					"The action Access will take if a user matches this policy. Infrastructure application policies can only use the Allow action.",
				choices: ["allow", "deny", "non_identity", "bypass"],
			},
			exclude: {
				type: "string",
				description:
					'Rules evaluated with a NOT logical operator. To match the policy, a user cannot meet any of the Exclude rules. Provide as a JSON array of objects. Shape: [({"group": {...}} | {"any_valid_service_token": {...}} | {"auth_context": {...}} | ...more)].',
				defaultDescription: "[]",
			},
			include: {
				type: "string",
				description:
					'Rules evaluated with an OR logical operator. A user needs to meet only one of the Include rules. Provide as a JSON array of objects. Shape: [({"group": {...}} | {"any_valid_service_token": {...}} | {"auth_context": {...}} | ...more)].',
			},
			name: { type: "string", description: "The name of the Access policy." },
			"policy-resolution-account-id": {
				type: "string",
				description:
					"The account ID used to resolve policy resources and identity for cross-account WARP authentication. The account must be trusted by the account that owns this policy.",
			},
			require: {
				type: "string",
				description:
					'Rules evaluated with an AND logical operator. To match the policy, a user must meet all of the Require rules. Provide as a JSON array of objects. Shape: [({"group": {...}} | {"any_valid_service_token": {...}} | {"auth_context": {...}} | ...more)].',
				defaultDescription: "[]",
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
	command: "update <policy-id>",
	describe: "Update an Access reusable policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access policies update",
				classification: {
					safeFlags: [
						"approval-required",
						"isolation-required",
						"mfa-config-mfa-disabled",
						"purpose-justification-required",
						"decision",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["decision"] === undefined) {
						argv["decision"] = await promptForRequiredEnumField(
							"decision",
							"The action Access will take if a user matches this policy. Infrastructure application policies can only use the Allow action.",
							["allow", "deny", "non_identity", "bypass"] as const
						);
					}
					if (argv["include"] === undefined) {
						throw new Error(
							"--include is required (or pass --body with this field set)."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name of the Access policy."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access policies update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/policies/${argv["policy-id"] == null ? "<policy-id>" : encodeURIComponent(String(argv["policy-id"]))}`,
						pathParams: { "policy-id": String(argv["policy-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										approval_groups: parseObjectArray(
											argv["approval-groups"],
											"approval-groups"
										),
										approval_required: argv["approval-required"],
										connection_rules: {
											rdp: {
												allowed_clipboard_local_to_remote_formats:
													argv[
														"connection-rules-rdp-allowed-clipboard-local-to-remote-formats"
													],
												allowed_clipboard_remote_to_local_formats:
													argv[
														"connection-rules-rdp-allowed-clipboard-remote-to-local-formats"
													],
											},
										},
										isolation_required: argv["isolation-required"],
										mfa_config: {
											allowed_authenticators:
												argv["mfa-config-allowed-authenticators"],
											mfa_disabled: argv["mfa-config-mfa-disabled"],
											session_duration: argv["mfa-config-session-duration"],
										},
										purpose_justification_prompt:
											argv["purpose-justification-prompt"],
										purpose_justification_required:
											argv["purpose-justification-required"],
										session_duration: argv["session-duration"],
										decision: argv["decision"],
										exclude: parseObjectArray(argv["exclude"], "exclude"),
										include: parseObjectArray(argv["include"], "include"),
										name: argv["name"],
										policy_resolution_account_id:
											argv["policy-resolution-account-id"],
										require: parseObjectArray(argv["require"], "require"),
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
							policy_id: argv["policy-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					approval_groups: parseObjectArray(
						argv["approval-groups"],
						"approval-groups"
					),
					approval_required: argv["approval-required"],
					connection_rules: {
						rdp: {
							allowed_clipboard_local_to_remote_formats:
								argv[
									"connection-rules-rdp-allowed-clipboard-local-to-remote-formats"
								],
							allowed_clipboard_remote_to_local_formats:
								argv[
									"connection-rules-rdp-allowed-clipboard-remote-to-local-formats"
								],
						},
					},
					isolation_required: argv["isolation-required"],
					mfa_config: {
						allowed_authenticators: argv["mfa-config-allowed-authenticators"],
						mfa_disabled: argv["mfa-config-mfa-disabled"],
						session_duration: argv["mfa-config-session-duration"],
					},
					purpose_justification_prompt: argv["purpose-justification-prompt"],
					purpose_justification_required:
						argv["purpose-justification-required"],
					session_duration: argv["session-duration"],
					decision: argv["decision"],
					exclude: parseObjectArray(argv["exclude"], "exclude"),
					include: parseObjectArray(argv["include"], "include"),
					name: argv["name"],
					policy_resolution_account_id: argv["policy-resolution-account-id"],
					require: parseObjectArray(argv["require"], "require"),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						policy_id: argv["policy-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
