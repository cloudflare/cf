import operation from "../../../_operations/zero-trust/cws/deployments/create.js";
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
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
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
			"$0 zero-trust cws deployments create\n\nCreates a deployment with the specified policy sets, domain ACL, and basic-auth credentials."
		),
		{
			"basic-auth-credential-ids": {
				type: "string",
				array: true,
				description: "IDs of basic-auth credentials to attach",
			},
			"default-mode": {
				type: "string",
				description: "Default traffic mode: ALLOW or BLOCK",
				choices: ["ALLOW", "BLOCK"],
			},
			description: {
				type: "string",
				description: "Optional free-form description.",
			},
			"domain-acl-id": {
				type: "string",
				description: "ID of the domain ACL to attach (omit or null for none)",
			},
			name: { type: "string", description: "Name of the deployment" },
			"on-error-action": {
				type: "string",
				description: "Action for runtime Rego errors. Omit to use BLOCK.",
				choices: ["BLOCK", "SKIP"],
				defaultDescription: '"BLOCK"',
			},
			"policy-set-ids": {
				type: "string",
				array: true,
				description: "IDs of policy sets to attach",
			},
			"rego-raise-error": {
				type: "boolean",
				description:
					"Whether OPA builtin failures are raised as runtime evaluation errors. Omit to use the default true value.",
				defaultDescription: "true",
			},
			tags: {
				type: "string",
				description:
					'Tags to attach. Keys are limited to 256 UTF-8 bytes and values to 1024 UTF-8 bytes. Provide as a JSON object. Shape: {"<key>": string}.',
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
	describe: "Create a new deployment",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws deployments create",
				classification: {
					safeFlags: [
						"default-mode",
						"on-error-action",
						"rego-raise-error",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["basic-auth-credential-ids"] === undefined) {
						throw new Error(
							"--basic-auth-credential-ids is required (or pass --body with this field set)."
						);
					}
					if (argv["default-mode"] === undefined) {
						argv["default-mode"] = await promptForRequiredEnumField(
							"default-mode",
							"Default traffic mode: ALLOW or BLOCK",
							["ALLOW", "BLOCK"] as const
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Name of the deployment"
						);
					}
					if (argv["policy-set-ids"] === undefined) {
						throw new Error(
							"--policy-set-ids is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust cws deployments create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cws/deployments`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											basic_auth_credential_ids:
												argv["basic-auth-credential-ids"],
											default_mode: argv["default-mode"],
											description: argv["description"],
											domain_acl_id: argv["domain-acl-id"],
											name: argv["name"],
											on_error_action: argv["on-error-action"],
											policy_set_ids: argv["policy-set-ids"],
											rego_raise_error: argv["rego-raise-error"],
											tags: parseJsonMap(argv["tags"], "tags"),
										},
										[["tags"]]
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
						basic_auth_credential_ids: argv["basic-auth-credential-ids"],
						default_mode: argv["default-mode"],
						description: argv["description"],
						domain_acl_id: argv["domain-acl-id"],
						name: argv["name"],
						on_error_action: argv["on-error-action"],
						policy_set_ids: argv["policy-set-ids"],
						rego_raise_error: argv["rego-raise-error"],
						tags: parseJsonMap(argv["tags"], "tags"),
					},
					[["tags"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
