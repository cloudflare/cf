import operation from "../../../_operations/zero-trust/dlp/entries/create.js";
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust dlp entries create\n\nCreates a DLP custom entry."
		),
		{
			description: { type: "string", description: "The description field" },
			enabled: { type: "boolean", description: "The enabled field" },
			name: { type: "string", description: "The name field" },
			"pattern-regex": {
				type: "string",
				description: "The pattern.regex field",
			},
			"pattern-validation": {
				type: "string",
				description: "The pattern.validation field",
				deprecated: true,
				choices: ["luhn"],
			},
			"profile-id": { type: "string", description: "The profile_id field" },
			"validator-ids": {
				type: "string",
				array: true,
				description:
					"Validators the new entry should reference, by id, at most 10.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). A new entry to create.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create custom entry",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dlp entries create",
				classification: {
					safeFlags: ["enabled", "pattern-validation", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
						);
					}
					if (argv["pattern-regex"] === undefined) {
						argv["pattern-regex"] = await promptForRequiredField(
							"pattern-regex",
							"The pattern.regex field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust dlp entries create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dlp/entries`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										description: argv["description"],
										enabled: argv["enabled"],
										name: argv["name"],
										pattern: {
											regex: argv["pattern-regex"],
											validation: argv["pattern-validation"],
										},
										profile_id: argv["profile-id"],
										validator_ids: argv["validator-ids"],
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
					description: argv["description"],
					enabled: argv["enabled"],
					name: argv["name"],
					pattern: {
						regex: argv["pattern-regex"],
						validation: argv["pattern-validation"],
					},
					profile_id: argv["profile-id"],
					validator_ids: argv["validator-ids"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
