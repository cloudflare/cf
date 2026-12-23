import operation from "../../../../_operations/stream/videos/captions/language/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 stream videos captions language delete <language>\n\nRemoves the captions or subtitles from a video."
			)
			.positional("language", {
				type: "string",
				description: "The language tag in BCP 47 format.",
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
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "delete <language>",
	describe: "Delete captions or subtitles",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos captions language delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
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
						command: "cf stream videos captions language delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						pathParams: {
							identifier: String(argv["identifier"] ?? ""),
							language: String(argv["language"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							identifier: argv["identifier"],
							language: argv["language"],
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `Remove this caption?`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						account_id: accountId,
						identifier: argv["identifier"],
						language: argv["language"],
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
