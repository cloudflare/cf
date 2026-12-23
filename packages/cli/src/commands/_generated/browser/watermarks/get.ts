import operation from "../../_operations/browser/watermarks/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/browser.ts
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
		yargs
			.usage(
				"$0 browser watermarks get <watermarkId>\n\nReturns details for a specific watermark including the base64-encoded logo."
			)
			.positional("watermark-id", {
				type: "string",
				description: "Watermark UUID",
				demandOption: true,
			}),
		{
			"include-logo": {
				type: "string",
				description: "Include base64-encoded logo in response (default: false)",
				choices: ["true", "false"],
				defaultDescription: '"false"',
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
	command: "get <watermarkId>",
	describe: "Get a specific watermark",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser watermarks get",
				classification: {
					safeFlags: ["include-logo", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					include_logo: argv["include-logo"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf browser watermarks get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "watermark-id": String(argv["watermark-id"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							watermarkId: argv["watermark-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						watermarkId: argv["watermark-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
