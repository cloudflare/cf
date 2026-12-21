import operation from "../../_operations/wallets/activation/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/wallets.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	requireBooleanBodyLiterals,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 wallets activation create\n\nRecords acceptance of the wallets terms of service and enables wallets for the account. Only accounts approved for Monetization Gateway can activate wallets; any other account is forbidden."
		),
		{
			"accepted-terms-of-service": {
				type: "boolean",
				description: "Confirms acceptance of the wallets terms of service.",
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
	describe: "Activate account wallets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "wallets activation create",
				classification: {
					safeFlags: ["accepted-terms-of-service", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["accepted-terms-of-service"] !== true) {
						throw new Error(
							"--accepted-terms-of-service must be explicitly set to true (or passed in --body)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf wallets activation create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/wallets/activation`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? requireBooleanBodyLiterals(parseBody(argv.body), {
										accepted_terms_of_service: true,
									})
								: compactBody({
										accepted_terms_of_service:
											argv["accepted-terms-of-service"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? requireBooleanBodyLiterals(parseBody(argv.body), {
								accepted_terms_of_service: true,
							})
						: undefined;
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
					accepted_terms_of_service: argv["accepted-terms-of-service"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
