import operation from "../../_operations/images/keys/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/images.ts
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
				"$0 images keys create <signing-key-name>\n\nCreate a new CF Images signing key with specified name. Returns all keys available."
			)
			.positional("signing-key-name", {
				type: "string",
				description: "Signing key name",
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
	command: "create <signing-key-name>",
	describe: "Create a new Signing Key",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "images keys create",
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
					await formatDryRun({
						command: "cf images keys create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"signing-key-name": String(argv["signing-key-name"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							signing_key_name: argv["signing-key-name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						account_id: accountId,
						signing_key_name: argv["signing-key-name"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
