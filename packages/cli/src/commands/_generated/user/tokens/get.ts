import operation from "../../_operations/user/tokens/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 user tokens get <token-id>\n\nGet information about a specific token."
			)
			.positional("token-id", {
				type: "string",
				description: "Token identifier tag.",
				demandOption: true,
			}),
		{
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
	command: "get <token-id>",
	describe: "Token Details",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user tokens get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf user tokens get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "token-id": String(argv["token-id"] ?? "") },
						request: client.prepare(operation, { token_id: argv["token-id"] }),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { token_id: argv["token-id"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
