import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * copy command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	setNestedValue,
} from "#lib/body-parser.js";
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
			"$0 stream videos copy\n\nUploads a video to Stream from a provided URL."
		),
		{
			"upload-creator": {
				type: "string",
				description: "A user-defined identifier for the media creator.",
			},
			"allowed-origins": {
				type: "string",
				array: true,
				description:
					"Lists the origins allowed to display the video. Enter allowed origin domains in an array and use `*` for wildcard subdomains. Empty arrays allow the video to be viewed on any origin.",
			},
			creator: {
				type: "string",
				description: "A user-defined identifier for the media creator.",
			},
			"encoding-mode": {
				type: "string",
				description:
					"Specifies whether to generate a preview rendition before the standard encoding ladder. `default` generates only the standard encoding ladder. `previewFirst` generates a preview rendition first.",
				choices: ["default", "previewFirst"],
				defaultDescription: '"default"',
			},
			input: {
				type: "string",
				description:
					"A video's URL. The server must be publicly routable and support `HTTP HEAD` requests and `HTTP GET` range requests. The server should respond to `HTTP HEAD` requests with a `content-range` header that includes the size of the file. This is the preferred field over `url`.",
			},
			meta: {
				type: "string",
				description:
					'A user modifiable key-value store used to reference other systems of record for managing videos. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			name: {
				type: "string",
				description: "A video's name. Used for legacy compatibility.",
			},
			"require-signed-urls": {
				type: "boolean",
				description:
					"Indicates whether the video can be a accessed using the UID. When set to `true`, a signed token must be generated with a signing key to view the video.",
				defaultDescription: "false",
			},
			"scheduled-deletion": {
				type: "string",
				description:
					"Indicates the date and time at which the video will be deleted. Omit the field to indicate no change, or include with a `null` value to remove an existing scheduled deletion. If specified, must be at least 30 days from upload time.",
			},
			"thumbnail-timestamp-pct": {
				type: "number",
				description:
					"The timestamp for a thumbnail image calculated as a percentage value of the video's duration. To convert from a second-wise timestamp to a percentage, divide the desired timestamp by the total duration of the video.  If this value is not set, the default thumbnail image is taken from 0s of the video.",
				defaultDescription: "0",
			},
			url: {
				type: "string",
				description:
					"A video's URL. The server must be publicly routable and support `HTTP HEAD` requests and `HTTP GET` range requests. The server should respond to `HTTP HEAD` requests with a `content-range` header that includes the size of the file. This field is deprecated in favor of `input`.",
			},
			"watermark-uid": {
				type: "string",
				description: "The unique identifier for the watermark profile.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Copy upload request. Provide `input` (preferred) or `url` (deprecated).",
			},
		}
	).coerce(
		"thumbnail-timestamp-pct",
		finiteNumber("--thumbnail-timestamp-pct")
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "copy",
	describe: "Upload videos from a URL",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos copy",
				classification: {
					safeFlags: ["encoding-mode", "require-signed-urls", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["upload-creator"] !== undefined)
					headers["Upload-Creator"] = String(argv["upload-creator"]);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf stream videos copy",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/stream/copy`,
						pathParams: {},
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											allowedOrigins: argv["allowed-origins"],
											creator: argv["creator"],
											encodingMode: argv["encoding-mode"],
											input: argv["input"],
											meta: parseJsonMap(argv["meta"], "meta"),
											name: argv["name"],
											requireSignedURLs: argv["require-signed-urls"],
											scheduledDeletion: argv["scheduled-deletion"],
											thumbnailTimestampPct: argv["thumbnail-timestamp-pct"],
											url: argv["url"],
											watermark: {
												uid: argv["watermark-uid"],
											},
										},
										[["meta"]]
									),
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
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/stream/copy`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["allowed-origins"] !== undefined)
					setNestedValue(bodyData, ["allowedOrigins"], argv["allowed-origins"]);
				if (argv["creator"] !== undefined)
					setNestedValue(bodyData, ["creator"], argv["creator"]);
				if (argv["encoding-mode"] !== undefined)
					setNestedValue(bodyData, ["encodingMode"], argv["encoding-mode"]);
				if (argv["input"] !== undefined)
					setNestedValue(bodyData, ["input"], argv["input"]);
				if (argv["meta"] !== undefined)
					setNestedValue(
						bodyData,
						["meta"],
						parseJsonMap(argv["meta"], "meta")
					);
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				if (argv["require-signed-urls"] !== undefined)
					setNestedValue(
						bodyData,
						["requireSignedURLs"],
						argv["require-signed-urls"]
					);
				if (argv["scheduled-deletion"] !== undefined)
					setNestedValue(
						bodyData,
						["scheduledDeletion"],
						argv["scheduled-deletion"]
					);
				if (argv["thumbnail-timestamp-pct"] !== undefined)
					setNestedValue(
						bodyData,
						["thumbnailTimestampPct"],
						argv["thumbnail-timestamp-pct"]
					);
				if (argv["url"] !== undefined)
					setNestedValue(bodyData, ["url"], argv["url"]);
				if (argv["watermark-uid"] !== undefined)
					setNestedValue(bodyData, ["watermark", "uid"], argv["watermark-uid"]);
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/stream/copy`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
