import operation from "../../../_operations/zero-trust/access/signing-keys/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust access signing-keys update\n\nUpdates the Access key rotation settings for an account. Settings left out of the request keep their current value."
		),
		{
			"enable-post-quantum-keys": {
				type: "boolean",
				description:
					"Whether the account has post-quantum (ML-DSA-44) signing keys. Setting it to `true` provisions them, after which applications can set `assertion_alg`. The keys cannot be removed, so it cannot be set back to `false`. Post-quantum signing keys are currently in beta.",
				defaultDescription: "false",
			},
			"key-rotation-interval-days": {
				type: "number",
				description: "The number of days between key rotations.",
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
	).coerce(
		"key-rotation-interval-days",
		finiteNumber("--key-rotation-interval-days")
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update the Access key configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access signing-keys update",
				classification: {
					safeFlags: ["enable-post-quantum-keys", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust access signing-keys update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enable_post_quantum_keys: argv["enable-post-quantum-keys"],
					key_rotation_interval_days: argv["key-rotation-interval-days"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust access signing-keys update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
