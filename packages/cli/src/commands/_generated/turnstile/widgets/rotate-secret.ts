import operation from "../../_operations/turnstile/widgets/rotate-secret.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * rotate-secret command
 * @generated from apis/overlays/turnstile.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 turnstile widgets rotate-secret <sitekey>\n\nGenerates a new secret key for this widget. If `invalidate_immediately` is set to `false`, the previous secret remains valid for 2 hours. Note that secrets cannot be rotated again during the grace period."
			)
			.positional("sitekey", {
				type: "string",
				description: "Unique identifier for a Turnstile widget.",
				demandOption: true,
			}),
		{
			"invalidate-immediately": {
				type: "boolean",
				description:
					"If `invalidate_immediately` is set to `false`, the previous secret will\nremain valid for two hours. Otherwise, the secret is immediately\ninvalidated, and requests using it will be rejected.\n",
				defaultDescription: "false",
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
	command: "rotate-secret <sitekey>",
	describe: "Rotate Secret for a Turnstile Widget",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "turnstile widgets rotate-secret",
				classification: {
					safeFlags: ["invalidate-immediately", "dry-run"],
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
							command: "cf turnstile widgets rotate-secret",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { sitekey: String(argv["sitekey"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								sitekey: argv["sitekey"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							sitekey: argv["sitekey"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					invalidate_immediately: argv["invalidate-immediately"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf turnstile widgets rotate-secret",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { sitekey: String(argv["sitekey"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							sitekey: argv["sitekey"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						sitekey: argv["sitekey"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
