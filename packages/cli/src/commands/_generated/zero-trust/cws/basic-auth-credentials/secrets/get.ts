import operation from "../../../../_operations/zero-trust/cws/basic-auth-credentials/secrets/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust cws basic-auth-credentials secrets get <secret-id>\n\nReturns the specified secret's metadata without exposing its password or hash."
		)
		.positional("secret-id", {
			type: "string",
			description: "ID of the secret to retrieve",
			demandOption: true,
		})
		.option("credential-id", {
			type: "string",
			description: "ID of the parent credential",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <secret-id>",
	describe: "Get a basic-auth secret by ID",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws basic-auth-credentials secrets get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							credential_id: argv["credential-id"],
							secret_id: argv["secret-id"],
						},
						{
							command: "cf zero-trust cws basic-auth-credentials secrets get",
							path: "/accounts/{account_id}/cws/basic-auth-credentials/{credential_id}/secrets/{secret_id}",
							pathParams: {
								credential_id: "credential-id",
								secret_id: "secret-id",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						credential_id: argv["credential-id"],
						secret_id: argv["secret-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
