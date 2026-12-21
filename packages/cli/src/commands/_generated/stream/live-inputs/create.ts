import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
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
			"$0 stream live-inputs create\n\nCreates a live input, and returns credentials that you or your users can use to stream live video to Cloudflare Stream."
		),
		{
			"idempotency-key": {
				type: "string",
				description:
					"Prevents duplicate live inputs from being created when retrying this request. The key is scoped to the account, may contain up to 255 bytes, and expires six hours after the live input is created. Reusing a key for a deleted input before expiry returns a 409 Conflict response.",
			},
			"default-creator": {
				type: "string",
				description: "Sets the creator ID asssociated with this live input.",
			},
			"delete-recording-after-days": {
				type: "number",
				description:
					"Indicates the number of days after which the live inputs recordings will be deleted. When a stream completes and the recording is ready, the value is used to calculate a scheduled deletion date for that recording. Omit the field to indicate no change, or include with a `null` value to remove an existing scheduled deletion.",
			},
			enabled: {
				type: "boolean",
				description:
					"Indicates whether the live input is enabled and can accept streams.",
				defaultDescription: "true",
			},
			meta: {
				type: "string",
				description:
					'A user modifiable key-value store used to reference other systems of record for managing live inputs. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"prefer-low-latency": {
				type: "boolean",
				description:
					"When enabled, the live stream is delivered using Low-Latency HLS (LL-HLS), reducing glass-to-glass latency for viewers at the cost of reduced player compatibility.",
				defaultDescription: "false",
			},
			"recording-allowed-origins": {
				type: "string",
				array: true,
				description:
					"Lists the origins allowed to display videos created with this input. Enter allowed origin domains in an array and use `*` for wildcard subdomains. An empty array allows videos to be viewed on any origin.",
			},
			"recording-hide-live-viewer-count": {
				type: "boolean",
				description:
					"Disables reporting the number of live viewers when this property is set to `true`.",
				defaultDescription: "false",
			},
			"recording-mode": {
				type: "string",
				description:
					"Specifies the recording behavior for the live input. Set this value to `off` to prevent a recording. Set the value to `automatic` to begin a recording and transition to on-demand after Stream Live stops receiving input.",
				choices: ["off", "automatic"],
				defaultDescription: '"off"',
			},
			"recording-require-signed-urls": {
				type: "boolean",
				description:
					"Indicates if a video using the live input has the `requireSignedURLs` property set. Also enforces access controls on any video recording of the livestream with the live input.",
				defaultDescription: "false",
			},
			"recording-timeout-seconds": {
				type: "number",
				description:
					"Determines the amount of time a live input configured in `automatic` mode should wait before a recording transitions from live to on-demand. `0` is recommended for most use cases and indicates the platform default should be used.",
				defaultDescription: "0",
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
		.coerce(
			"delete-recording-after-days",
			finiteNumber("--delete-recording-after-days")
		)
		.coerce(
			"recording-timeout-seconds",
			finiteNumber("--recording-timeout-seconds")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a live input",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream live-inputs create",
				classification: {
					safeFlags: [
						"enabled",
						"prefer-low-latency",
						"recording-hide-live-viewer-count",
						"recording-mode",
						"recording-require-signed-urls",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["idempotency-key"] !== undefined)
					headers["Idempotency-Key"] = String(argv["idempotency-key"]);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf stream live-inputs create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/stream/live_inputs`,
						pathParams: {},
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											defaultCreator: argv["default-creator"],
											deleteRecordingAfterDays:
												argv["delete-recording-after-days"],
											enabled: argv["enabled"],
											meta: parseJsonMap(argv["meta"], "meta"),
											preferLowLatency: argv["prefer-low-latency"],
											recording: {
												allowedOrigins: argv["recording-allowed-origins"],
												hideLiveViewerCount:
													argv["recording-hide-live-viewer-count"],
												mode: argv["recording-mode"],
												requireSignedURLs:
													argv["recording-require-signed-urls"],
												timeoutSeconds: argv["recording-timeout-seconds"],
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
							`/accounts/${accountId}/stream/live_inputs`,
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
				if (argv["default-creator"] !== undefined)
					setNestedValue(bodyData, ["defaultCreator"], argv["default-creator"]);
				if (argv["delete-recording-after-days"] !== undefined)
					setNestedValue(
						bodyData,
						["deleteRecordingAfterDays"],
						argv["delete-recording-after-days"]
					);
				if (argv["enabled"] !== undefined)
					setNestedValue(bodyData, ["enabled"], argv["enabled"]);
				if (argv["meta"] !== undefined)
					setNestedValue(
						bodyData,
						["meta"],
						parseJsonMap(argv["meta"], "meta")
					);
				if (argv["prefer-low-latency"] !== undefined)
					setNestedValue(
						bodyData,
						["preferLowLatency"],
						argv["prefer-low-latency"]
					);
				if (argv["recording-allowed-origins"] !== undefined)
					setNestedValue(
						bodyData,
						["recording", "allowedOrigins"],
						argv["recording-allowed-origins"]
					);
				if (argv["recording-hide-live-viewer-count"] !== undefined)
					setNestedValue(
						bodyData,
						["recording", "hideLiveViewerCount"],
						argv["recording-hide-live-viewer-count"]
					);
				if (argv["recording-mode"] !== undefined)
					setNestedValue(
						bodyData,
						["recording", "mode"],
						argv["recording-mode"]
					);
				if (argv["recording-require-signed-urls"] !== undefined)
					setNestedValue(
						bodyData,
						["recording", "requireSignedURLs"],
						argv["recording-require-signed-urls"]
					);
				if (argv["recording-timeout-seconds"] !== undefined)
					setNestedValue(
						bodyData,
						["recording", "timeoutSeconds"],
						argv["recording-timeout-seconds"]
					);
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/stream/live_inputs`,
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
