import operation from "../../../_operations/stream/videos/audio-tracks/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 stream videos audio-tracks edit <audio-identifier>\n\nEdits additional audio tracks on a video. Editing the default status of an audio track to `true` will mark all other audio tracks on the video default status to `false`."
		)
		.positional("audio-identifier", {
			type: "string",
			description: "The unique identifier for an additional audio track.",
			demandOption: true,
		})
		.option("identifier", {
			type: "string",
			description: "A Cloudflare-generated unique identifier for a media item.",
			demandOption: true,
		})
		.option("default", {
			type: "boolean",
			description:
				"Denotes whether the audio track will be played by default in a player.",
		})
		.option("label", {
			type: "string",
			description:
				"A string to uniquely identify the track amongst other audio track labels for the specified video.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <audio-identifier>",
	describe: "Edit additional audio tracks on a video",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos audio-tracks edit",
				classification: {
					safeFlags: ["default", "dry-run"],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								identifier: argv["identifier"],
								audio_identifier: argv["audio-identifier"],
							},
							{
								command: "cf stream videos audio-tracks edit",
								path: "/accounts/{account_id}/stream/{identifier}/audio/{audio_identifier}",
								pathParams: {
									identifier: "identifier",
									audio_identifier: "audio-identifier",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
							audio_identifier: argv["audio-identifier"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					default: argv["default"],
					label: argv["label"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
							audio_identifier: argv["audio-identifier"],
						},
						{
							command: "cf stream videos audio-tracks edit",
							path: "/accounts/{account_id}/stream/{identifier}/audio/{audio_identifier}",
							pathParams: {
								identifier: "identifier",
								audio_identifier: "audio-identifier",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						identifier: argv["identifier"],
						audio_identifier: argv["audio-identifier"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
