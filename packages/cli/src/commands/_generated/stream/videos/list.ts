import operation from "../../_operations/stream/videos/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 stream videos list\n\nLists up to 1000 videos from a single request. For a specific range, refer to the optional parameters."
		),
		{
			status: {
				type: "string",
				description:
					"Specifies the processing status for all quality levels for a video.",
				choices: [
					"pendingupload",
					"downloading",
					"queued",
					"inprogress",
					"ready",
					"error",
					"live-inprogress",
				],
			},
			creator: {
				type: "string",
				description: "A user-defined identifier for the media creator.",
			},
			type: {
				type: "string",
				description: "Specifies whether the video is `vod` or `live`.",
			},
			asc: {
				type: "boolean",
				description: "Lists videos in ascending order of creation.",
				defaultDescription: "false",
			},
			"video-name": {
				type: "string",
				description:
					"Provides a fast, exact string match on the `name` key in the `meta` field.",
			},
			search: {
				type: "string",
				description:
					"Provides a partial word match of the `name` key in the `meta` field. Slow for medium to large video libraries. May be unavailable for very large libraries.",
			},
			start: {
				type: "string",
				description: "Lists videos created after the specified date.",
			},
			end: {
				type: "string",
				description: "Lists videos created before the specified date.",
			},
			"include-counts": {
				type: "boolean",
				description:
					"Includes the total number of videos associated with the submitted query parameters.",
				defaultDescription: "false",
			},
			id: {
				type: "string",
				description:
					"Filter by video ID(s). Can be a single ID or a comma-separated list of IDs.",
			},
			name: {
				type: "string",
				description:
					"Filter by video name/UID(s). Can be a single name or a comma-separated list.",
			},
			"live-input-id": {
				type: "string",
				description:
					"Filter by live input ID to find videos associated with a specific live stream.",
			},
			before: {
				type: "string",
				description:
					"Alias for 'end'. Returns videos created before this date/time (RFC 3339 format).",
			},
			after: {
				type: "string",
				description:
					"Alias for 'start'. Returns videos created after this date/time (RFC 3339 format).",
			},
			limit: {
				type: "number",
				description:
					"Maximum number of videos to return (default 1000, max 1000).",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("limit", finiteNumber("--limit"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List videos",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos list",
				classification: {
					safeFlags: ["status", "asc", "include-counts", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					creator: argv["creator"],
					type: argv["type"],
					asc: argv["asc"],
					video_name: argv["video-name"],
					search: argv["search"],
					start: argv["start"],
					end: argv["end"],
					include_counts: argv["include-counts"],
					id: argv["id"],
					name: argv["name"],
					live_input_id: argv["live-input-id"],
					before: argv["before"],
					after: argv["after"],
					limit: argv["limit"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf stream videos list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/stream`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
