import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	fetchRawBytes,
	prepareRawRequest,
	writeRawOutput,
} from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust dex commands results get <filename>\n\nDownloads artifacts for an executed command. Bulk downloads are not supported"
			)
			.positional("filename", {
				type: "string",
				description:
					"The name of the file to be downloaded, including the \`.zip\` extension.",
				demandOption: true,
			}),
		{
			"command-id": {
				type: "string",
				description: "Unique identifier for command.",
				demandOption: true,
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			text: {
				type: "boolean",
				description:
					"Decode the response body as UTF-8 text instead of writing raw bytes",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <filename>",
	describe: "Download command output file",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex commands results get",
				classification: {
					safeFlags: ["dry-run", "text"],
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
						command: "cf zero-trust dex commands results get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							"command-id": String(argv["command-id"] ?? ""),
							filename: String(argv["filename"] ?? ""),
						},
						request: await prepareRawRequest(
							`/accounts/${accountId}/dex/commands/${encodeURIComponent(String(argv["command-id"]))}/downloads/${encodeURIComponent(String(argv["filename"]))}`,
							{
								method: "GET",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
							}
						),
					});
					return;
				}
				const __cfRawBytes = await withProgress(`Loading`, async () =>
					fetchRawBytes(
						`/accounts/${accountId}/dex/commands/${encodeURIComponent(String(argv["command-id"]))}/downloads/${encodeURIComponent(String(argv["filename"]))}`,
						{
							method: "GET",
							local: argv.local === true,
							persistTo: argv.persistTo as string | undefined,
						}
					)
				);
				writeRawOutput(
					argv.text === true ? __cfRawBytes.toString("utf-8") : __cfRawBytes
				);
				return;
			}
		),
};

export default command;
