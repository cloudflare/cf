import operation from "../../../_operations/realtime/kit/recordings/start.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * start command
 * @generated from apis/overlays/realtime.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 realtime kit recordings start <app-id>\n\nStarts recording a meeting. The meeting can be started by an App admin directly, or a participant with permissions to start a recording, based on the type of authorization used."
			)
			.positional("app-id", {
				type: "string",
				description: "The app identifier tag.",
				demandOption: true,
			}),
		{
			"allow-multiple-recordings": {
				type: "boolean",
				description:
					"By default, a meeting allows only one recording to run at a time. Enabling the `allow_multiple_recordings` parameter to true allows you to initiate multiple recordings concurrently in the same meeting. This allows you to record separate videos of the same meeting with different configurations, such as portrait mode or landscape mode.",
				defaultDescription: "false",
			},
			"audio-config-channel": {
				type: "string",
				description:
					"Audio signal pathway within an audio file that carries a specific sound source.",
				choices: ["mono", "stereo"],
				defaultDescription: '"stereo"',
			},
			"audio-config-codec": {
				type: "string",
				description:
					"Codec using which the recording will be encoded. If VP8/VP9 is selected for videoConfig, changing audioConfig is not allowed. In this case, the codec in the audioConfig is automatically set to vorbis.",
				choices: ["MP3", "AAC"],
				defaultDescription: '"AAC"',
			},
			"audio-config-export-file": {
				type: "boolean",
				description: "Controls whether to export audio file seperately",
				defaultDescription: "true",
			},
			"file-name-prefix": {
				type: "string",
				description: "Update the recording file name.",
			},
			"interactive-config-type": {
				type: "string",
				description: "The metadata is presented in the form of ID3 tags.",
				choices: ["ID3"],
			},
			"max-seconds": {
				type: "number",
				description:
					"Specifies the maximum duration for recording in seconds, ranging from a minimum of 60 seconds to a maximum of 24 hours.",
			},
			"meeting-id": {
				type: "string",
				description: "ID of the meeting to record.",
			},
			"realtimekit-bucket-config-enabled": {
				type: "boolean",
				description:
					"Controls whether recordings are uploaded to RealtimeKit's bucket. If set to false, `download_url`, `audio_download_url`, `download_url_expiry` won't be generated for a recording.",
			},
			"rtmp-out-config-rtmp-url": {
				type: "string",
				description: "RTMP URL to stream to",
			},
			"storage-config-type": {
				type: "string",
				description: "The storage_config.type field",
				choices: ["gcs", "aws", "azure", "digitalocean", "sftp", "cloudflare"],
			},
			url: {
				type: "string",
				description: "Pass a custom url to record arbitary screen",
			},
			"video-config-codec": {
				type: "string",
				description: "Codec using which the recording will be encoded.",
				choices: ["H264", "VP8", "VP9"],
				defaultDescription: '"H264"',
			},
			"video-config-export-file": {
				type: "boolean",
				description: "Controls whether to export video file seperately",
				defaultDescription: "true",
			},
			"video-config-height": {
				type: "number",
				description: "Height of the recording video in pixels",
				defaultDescription: "720",
			},
			"video-config-watermark-position": {
				type: "string",
				description: "Position of the watermark",
				choices: ["left top", "right top", "left bottom", "right bottom"],
				defaultDescription: '"left top"',
			},
			"video-config-watermark-size-height": {
				type: "number",
				description: "Height of the watermark in px",
			},
			"video-config-watermark-size-width": {
				type: "number",
				description: "Width of the watermark in px",
			},
			"video-config-watermark-url": {
				type: "string",
				description: "URL of the watermark image",
			},
			"video-config-width": {
				type: "number",
				description: "Width of the recording video in pixels",
				defaultDescription: "1280",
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
	)
		.coerce("max-seconds", finiteNumber("--max-seconds"))
		.coerce("video-config-height", finiteNumber("--video-config-height"))
		.coerce(
			"video-config-watermark-size-height",
			finiteNumber("--video-config-watermark-size-height")
		)
		.coerce(
			"video-config-watermark-size-width",
			finiteNumber("--video-config-watermark-size-width")
		)
		.coerce("video-config-width", finiteNumber("--video-config-width"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "start <app-id>",
	describe: "Start recording a meeting",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit recordings start",
				classification: {
					safeFlags: [
						"allow-multiple-recordings",
						"audio-config-channel",
						"audio-config-codec",
						"audio-config-export-file",
						"interactive-config-type",
						"realtimekit-bucket-config-enabled",
						"storage-config-type",
						"video-config-codec",
						"video-config-export-file",
						"video-config-watermark-position",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["meeting-id"] === undefined) {
						argv["meeting-id"] = await promptForRequiredField(
							"meeting-id",
							"ID of the meeting to record."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf realtime kit recordings start",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/realtime/kit/${argv["app-id"] == null ? "<app-id>" : encodeURIComponent(String(argv["app-id"]))}/recordings`,
						pathParams: { "app-id": String(argv["app-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										allow_multiple_recordings:
											argv["allow-multiple-recordings"],
										audio_config: {
											channel: argv["audio-config-channel"],
											codec: argv["audio-config-codec"],
											export_file: argv["audio-config-export-file"],
										},
										file_name_prefix: argv["file-name-prefix"],
										interactive_config: {
											type: argv["interactive-config-type"],
										},
										max_seconds: argv["max-seconds"],
										meeting_id: argv["meeting-id"],
										realtimekit_bucket_config: {
											enabled: argv["realtimekit-bucket-config-enabled"],
										},
										rtmp_out_config: {
											rtmp_url: argv["rtmp-out-config-rtmp-url"],
										},
										storage_config: {
											type: argv["storage-config-type"],
										},
										url: argv["url"],
										video_config: {
											codec: argv["video-config-codec"],
											export_file: argv["video-config-export-file"],
											height: argv["video-config-height"],
											watermark: {
												position: argv["video-config-watermark-position"],
												size: {
													height: argv["video-config-watermark-size-height"],
													width: argv["video-config-watermark-size-width"],
												},
												url: argv["video-config-watermark-url"],
											},
											width: argv["video-config-width"],
										},
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					allow_multiple_recordings: argv["allow-multiple-recordings"],
					audio_config: {
						channel: argv["audio-config-channel"],
						codec: argv["audio-config-codec"],
						export_file: argv["audio-config-export-file"],
					},
					file_name_prefix: argv["file-name-prefix"],
					interactive_config: {
						type: argv["interactive-config-type"],
					},
					max_seconds: argv["max-seconds"],
					meeting_id: argv["meeting-id"],
					realtimekit_bucket_config: {
						enabled: argv["realtimekit-bucket-config-enabled"],
					},
					rtmp_out_config: {
						rtmp_url: argv["rtmp-out-config-rtmp-url"],
					},
					storage_config: {
						type: argv["storage-config-type"],
					},
					url: argv["url"],
					video_config: {
						codec: argv["video-config-codec"],
						export_file: argv["video-config-export-file"],
						height: argv["video-config-height"],
						watermark: {
							position: argv["video-config-watermark-position"],
							size: {
								height: argv["video-config-watermark-size-height"],
								width: argv["video-config-watermark-size-width"],
							},
							url: argv["video-config-watermark-url"],
						},
						width: argv["video-config-width"],
					},
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						app_id: argv["app-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
