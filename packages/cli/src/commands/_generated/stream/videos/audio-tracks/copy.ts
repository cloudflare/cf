import operation from "../../../_operations/stream/videos/audio-tracks/copy.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * copy command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 stream videos audio-tracks copy <identifier>\n\nAdds an additional audio track to a video using the provided audio track URL."
			)
			.positional("identifier", {
				type: "string",
				description:
					"A Cloudflare-generated unique identifier for a media item.",
				demandOption: true,
			}),
		{
			label: {
				type: "string",
				description:
					"A string to uniquely identify the track amongst other audio track labels for the specified video.",
			},
			url: {
				type: "string",
				description:
					"An audio track URL. The server must be publicly routable and support `HTTP HEAD` requests and `HTTP GET` range requests. The server should respond to `HTTP HEAD` requests with a `content-range` header that includes the size of the file.",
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
	command: "copy <identifier>",
	describe: "Add audio tracks to a video",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos audio-tracks copy",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["label"] === undefined) {
						argv["label"] = await promptForRequiredField(
							"label",
							"A string to uniquely identify the track amongst other audio track labels for the specified video."
						);
					}
				};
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
							command: "cf stream videos audio-tracks copy",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { identifier: String(argv["identifier"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								identifier: argv["identifier"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					label: argv["label"],
					url: argv["url"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf stream videos audio-tracks copy",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { identifier: String(argv["identifier"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						identifier: argv["identifier"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
