import operation from "../../../_operations/zero-trust/access/signing-keys/rotate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * rotate command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust access signing-keys rotate\n\nPerfoms a key rotation for an account."
		),
		{
			algorithm: {
				type: "string",
				description:
					"The signing algorithm whose keys to rotate. Rotates the keys of every algorithm provisioned for the account when omitted. `ML-DSA-44` requires `enable_post_quantum_keys` in the Access key configuration. Post-quantum signing keys are currently in beta.",
				choices: ["RS256", "ML-DSA-44"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "rotate",
	describe: "Rotate Access keys",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access signing-keys rotate",
				classification: {
					safeFlags: ["algorithm", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					algorithm: argv["algorithm"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust access signing-keys rotate",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, {
							account_id: accountId,
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
