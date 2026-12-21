import operation from "../../../../_operations/zero-trust/casb/actions/jobs/create.js";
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust casb actions jobs create\n\nCreate one or more asset-based remediation jobs per asset."
		),
		{
			"action-id": {
				type: "string",
				description: "The action to run against the provided asset(s).",
			},
			"asset-ids": {
				type: "string",
				array: true,
				description:
					"The assets to act on. At most 500 per request. Duplicates are ignored.",
			},
			"integration-id": {
				type: "string",
				description: "The integration that owns every asset in `asset_ids`.",
			},
			parameters: {
				type: "string",
				description:
					'Parameters passed to the remediation action. Defaults to an empty object. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for creating asset remediation jobs.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create asset remediation jobs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb actions jobs create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["action-id"] === undefined) {
						argv["action-id"] = await promptForRequiredField(
							"action-id",
							"The action to run against the provided asset(s)."
						);
					}
					if (argv["asset-ids"] === undefined) {
						throw new Error(
							"--asset-ids is required (or pass --body with this field set)."
						);
					}
					if (argv["integration-id"] === undefined) {
						argv["integration-id"] = await promptForRequiredField(
							"integration-id",
							"The integration that owns every asset in \`asset_ids\`."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust casb actions jobs create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/data-security/posture/actions/jobs`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											action_id: argv["action-id"],
											asset_ids: argv["asset-ids"],
											integration_id: argv["integration-id"],
											parameters: parseJsonMap(
												argv["parameters"],
												"parameters"
											),
										},
										[["parameters"]]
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
						action_id: argv["action-id"],
						asset_ids: argv["asset-ids"],
						integration_id: argv["integration-id"],
						parameters: parseJsonMap(argv["parameters"], "parameters"),
					},
					[["parameters"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
