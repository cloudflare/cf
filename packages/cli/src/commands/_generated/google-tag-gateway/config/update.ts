import operation from "../../_operations/google-tag-gateway/config/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/google-tag-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 google-tag-gateway config update\n\nUpdates the Google Tag Gateway configuration for a zone."
		)
		.option("enabled", {
			type: "boolean",
			description: "Enables or disables Google Tag Gateway for this zone.",
		})
		.option("endpoint", {
			type: "string",
			description:
				"Specifies the endpoint path for proxying Google Tag Manager requests. Use an absolute path starting with '/', with no nested paths and alphanumeric characters only (e.g. /metrics).",
		})
		.option("forward-client-ip-headers", {
			type: "boolean",
			description:
				"Requests forwarding of client IP-related headers when enabled. Forwarding occurs only when the deployed Google Tag Gateway worker supports this setting; otherwise, the headers are stripped. When disabled, client IP-related headers are stripped. If omitted, the previously stored value is kept; new configurations default to true.",
		})
		.option("hide-original-ip", {
			type: "boolean",
			description:
				"Deprecated. This value is stored but has no effect on traffic. Use `forwardClientIpHeaders` to request forwarding of client IP-related headers to Google. Optional in requests: if omitted, the previously stored value is kept. Responses always include it.",
		})
		.option("measurement-id", {
			type: "string",
			description:
				"Specify the Google Tag Manager container or measurement ID (e.g. GTM-XXXXXXX or G-XXXXXXXXXX).",
		})
		.option("set-up-tag", {
			type: "boolean",
			description:
				"Set up the associated Google Tag on the zone automatically when enabled.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Google Tag Gateway configuration for a zone.",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update Google Tag Gateway configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "google-tag-gateway config update",
				classification: {
					safeFlags: [
						"enabled",
						"forward-client-ip-headers",
						"hide-original-ip",
						"set-up-tag",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["endpoint"] === undefined) {
						argv["endpoint"] = await promptForRequiredField(
							"endpoint",
							"Specifies the endpoint path for proxying Google Tag Manager requests. Use an absolute path starting with '/', with no nested paths and alphanumeric characters only (e.g. /metrics)."
						);
					}
					if (argv["measurement-id"] === undefined) {
						argv["measurement-id"] = await promptForRequiredField(
							"measurement-id",
							"Specify the Google Tag Manager container or measurement ID (e.g. GTM-XXXXXXX or G-XXXXXXXXXX)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf google-tag-gateway config update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/settings/google-tag-gateway/config`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										enabled: argv["enabled"],
										endpoint: resolveFileToken(
											argv["endpoint"] as string | undefined,
											"endpoint",
											"text"
										),
										forwardClientIpHeaders: argv["forward-client-ip-headers"],
										hideOriginalIp: argv["hide-original-ip"],
										measurementId: resolveFileToken(
											argv["measurement-id"] as string | undefined,
											"measurement-id",
											"text"
										),
										setUpTag: argv["set-up-tag"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					endpoint: resolveFileToken(
						argv["endpoint"] as string | undefined,
						"endpoint",
						"text"
					),
					forwardClientIpHeaders: argv["forward-client-ip-headers"],
					hideOriginalIp: argv["hide-original-ip"],
					measurementId: resolveFileToken(
						argv["measurement-id"] as string | undefined,
						"measurement-id",
						"text"
					),
					setUpTag: argv["set-up-tag"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
