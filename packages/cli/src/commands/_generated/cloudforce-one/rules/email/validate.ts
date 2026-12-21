import operation from "../../../_operations/cloudforce-one/rules/email/validate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * validate command
 * @generated from apis/overlays/cloudforce-one.ts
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
		yargs.usage(
			"$0 cloudforce-one rules email validate\n\nValidates structured email rule syntax and metadata."
		),
		{
			"condition-conditions": {
				type: "string",
				description:
					'The condition.conditions field. Provide as a JSON array of objects. Shape: [({"field": string, "operator": "==" | "!=" | ">" | ...more, "type": "scalar", "value": (string | number | boolean)} | {"conditions": [{...}], "field": string, "type": "array", "quantifier"?: "any" | "all"} | ...more)]. ? marks optional keys.',
			},
			"condition-operator": {
				type: "string",
				description: "The condition.operator field",
				choices: ["and", "or"],
			},
			"condition-type": {
				type: "string",
				description: "The condition.type field",
				choices: ["group"],
			},
			description: { type: "string", description: "The description field" },
			enabled: {
				type: "boolean",
				description: "The enabled field",
				defaultDescription: "true",
			},
			"existing-rule-id": {
				type: "string",
				description:
					"Existing rule ID to exclude from duplicate-name checks when validating an update.",
			},
			meta: {
				type: "string",
				description:
					'The meta field. Provide as a JSON array of objects. Shape: [{"key": string, "value": (string | number | boolean)}].',
			},
			name: { type: "string", description: "The name field" },
			status: {
				type: "string",
				description:
					"Disposition for matching email. This emits status metadata with the selected value.",
				choices: ["silent", "blocking"],
				defaultDescription: '"silent"',
			},
			strings: {
				type: "string",
				description:
					'The strings field. Provide as a JSON array of objects. Shape: [{"identifier": string, "type": "string_match", "value": string, "match_type"?: "text" | "hex" | "regex", "modifiers"?: ["nocase" | "wide" | "ascii" | ...more]}]. ? marks optional keys.',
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
	command: "validate",
	describe: "Validate an email rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one rules email validate",
				classification: {
					safeFlags: [
						"condition-operator",
						"condition-type",
						"enabled",
						"status",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["condition-conditions"] === undefined) {
						throw new Error(
							"--condition-conditions is required (or pass --body with this field set)."
						);
					}
					if (argv["condition-operator"] === undefined) {
						argv["condition-operator"] = await promptForRequiredEnumField(
							"condition-operator",
							"The condition.operator field",
							["and", "or"] as const
						);
					}
					if (argv["condition-type"] === undefined) {
						argv["condition-type"] = await promptForRequiredEnumField(
							"condition-type",
							"The condition.type field",
							["group"] as const
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one rules email validate",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/rules/structured/validate`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										condition: {
											conditions: parseObjectArray(
												argv["condition-conditions"],
												"condition-conditions"
											),
											operator: argv["condition-operator"],
											type: argv["condition-type"],
										},
										description: argv["description"],
										enabled: argv["enabled"],
										existing_rule_id: argv["existing-rule-id"],
										meta: parseObjectArray(argv["meta"], "meta"),
										name: argv["name"],
										status: argv["status"],
										strings: parseObjectArray(argv["strings"], "strings"),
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
					const result = await withProgress(`Validating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Validated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					condition: {
						conditions: parseObjectArray(
							argv["condition-conditions"],
							"condition-conditions"
						),
						operator: argv["condition-operator"],
						type: argv["condition-type"],
					},
					description: argv["description"],
					enabled: argv["enabled"],
					existing_rule_id: argv["existing-rule-id"],
					meta: parseObjectArray(argv["meta"], "meta"),
					name: argv["name"],
					status: argv["status"],
					strings: parseObjectArray(argv["strings"], "strings"),
				});
				const result = await withProgress(`Validating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Validated` });
			}
		),
};

export default command;
