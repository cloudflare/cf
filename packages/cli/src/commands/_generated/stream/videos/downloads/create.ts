import operation from "../../../_operations/stream/videos/downloads/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/stream.ts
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
				"$0 stream videos downloads create <download-type>\n\nCreates a download for a video of specified type. For backwards-compatibility, POST requests to /downloads will enable the default download."
			)
			.positional("download-type", {
				type: "string",
				description:
					"The type of downloads available are: \`default\`, \`audio\`.",
				demandOption: true,
			}),
		{
			identifier: {
				type: "string",
				description:
					"A Cloudflare-generated unique identifier for a media item.",
				demandOption: true,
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
	command: "create <download-type>",
	describe: "Create download",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos downloads create",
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
						command: "cf stream videos downloads create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							identifier: String(argv["identifier"] ?? ""),
							"download-type": String(argv["download-type"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							identifier: argv["identifier"],
							download_type: argv["download-type"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						account_id: accountId,
						identifier: argv["identifier"],
						download_type: argv["download-type"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
