import operation from "../../_operations/smart-shield/health-checks/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/smart-shield.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
	requireBooleanBodyLiterals,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 smart-shield health-checks update <healthcheck-id>\n\nUpdate a configured health check."
			)
			.positional("healthcheck-id", {
				type: "string",
				description: "Identifier.",
				demandOption: true,
			}),
		{
			errors: {
				type: "string",
				description:
					'The errors field. Provide as a JSON array of objects. Shape: [{"code": number, "message": string}].',
			},
			messages: {
				type: "string",
				description:
					'The messages field. Provide as a JSON array of objects. Shape: [{"code": number, "message": string}].',
			},
			"result-address": {
				type: "string",
				description:
					"The hostname or IP address of the origin server to run health checks on.",
			},
			"result-check-regions": {
				type: "string",
				array: true,
				description:
					"A list of regions from which to run health checks. Null means Cloudflare will pick a default region.",
			},
			"result-consecutive-fails": {
				type: "number",
				description:
					"The number of consecutive fails required from a health check before changing the health to unhealthy.",
				defaultDescription: "1",
			},
			"result-consecutive-successes": {
				type: "number",
				description:
					"The number of consecutive successes required from a health check before changing the health to healthy.",
				defaultDescription: "1",
			},
			"result-description": {
				type: "string",
				description: "A human-readable description of the health check.",
			},
			"result-http-config-allow-insecure": {
				type: "boolean",
				description:
					"Do not validate the certificate when the health check uses HTTPS.",
				defaultDescription: "false",
			},
			"result-http-config-expected-body": {
				type: "string",
				description:
					"A case-insensitive sub-string to look for in the response body. If this string is not found, the origin will be marked as unhealthy.",
			},
			"result-http-config-expected-codes": {
				type: "string",
				array: true,
				description:
					'The expected HTTP response codes (e.g. "200") or code ranges (e.g. "2xx" for all codes starting with 2) of the health check.',
				defaultDescription: '["200"]',
			},
			"result-http-config-follow-redirects": {
				type: "boolean",
				description:
					"Follow redirects if the origin returns a 3xx status code.",
				defaultDescription: "false",
			},
			"result-http-config-header": {
				type: "string",
				description:
					'The HTTP request headers to send in the health check. It is recommended you set a Host header by default. The User-Agent header cannot be overridden. Provide as a JSON object. Shape: {"<key>": [string]}.',
			},
			"result-http-config-method": {
				type: "string",
				description: "The HTTP method to use for the health check.",
				choices: ["GET", "HEAD"],
				defaultDescription: '"GET"',
			},
			"result-http-config-path": {
				type: "string",
				description: "The endpoint path to health check against.",
				defaultDescription: '"/"',
			},
			"result-http-config-port": {
				type: "number",
				description:
					"Port number to connect to for the health check. Defaults to 80 if type is HTTP or 443 if type is HTTPS.",
				defaultDescription: "80",
			},
			"result-interval": {
				type: "number",
				description:
					"The interval between each health check. Shorter intervals may give quicker notifications if the origin status changes, but will increase load on the origin as we check from multiple locations.",
				defaultDescription: "60",
			},
			"result-name": {
				type: "string",
				description:
					"A short name to identify the health check. Only alphanumeric characters, hyphens and underscores are allowed.",
			},
			"result-retries": {
				type: "number",
				description:
					"The number of retries to attempt in case of a timeout before marking the origin as unhealthy. Retries are attempted immediately.",
				defaultDescription: "2",
			},
			"result-suspended": {
				type: "boolean",
				description: "If suspended, no health checks are sent to the origin.",
				defaultDescription: "false",
			},
			"result-tcp-config-method": {
				type: "string",
				description: "The TCP connection method to use for the health check.",
				choices: ["connection_established"],
				defaultDescription: '"connection_established"',
			},
			"result-tcp-config-port": {
				type: "number",
				description:
					"Port number to connect to for the health check. Defaults to 80.",
				defaultDescription: "80",
			},
			"result-timeout": {
				type: "number",
				description:
					"The timeout (in seconds) before marking the health check as failed.",
				defaultDescription: "5",
			},
			"result-type": {
				type: "string",
				description:
					"The protocol to use for the health check. Currently supported protocols are 'HTTP', 'HTTPS' and 'TCP'.",
				defaultDescription: '"HTTP"',
			},
			success: {
				type: "boolean",
				description: "Whether the API call was successful.",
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
			"result-consecutive-fails",
			finiteNumber("--result-consecutive-fails")
		)
		.coerce(
			"result-consecutive-successes",
			finiteNumber("--result-consecutive-successes")
		)
		.coerce(
			"result-http-config-port",
			finiteNumber("--result-http-config-port")
		)
		.coerce("result-interval", finiteNumber("--result-interval"))
		.coerce("result-retries", finiteNumber("--result-retries"))
		.coerce("result-tcp-config-port", finiteNumber("--result-tcp-config-port"))
		.coerce("result-timeout", finiteNumber("--result-timeout"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <healthcheck-id>",
	describe: "Update Health Check",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "smart-shield health-checks update",
				classification: {
					safeFlags: [
						"result-http-config-allow-insecure",
						"result-http-config-follow-redirects",
						"result-http-config-method",
						"result-suspended",
						"result-tcp-config-method",
						"success",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["errors"] === undefined) {
						throw new Error(
							"--errors is required (or pass --body with this field set)."
						);
					}
					if (argv["messages"] === undefined) {
						throw new Error(
							"--messages is required (or pass --body with this field set)."
						);
					}
					if (argv["success"] !== true) {
						throw new Error(
							"--success must be explicitly set to true (or passed in --body)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf smart-shield health-checks update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/smart_shield/healthchecks/${argv["healthcheck-id"] == null ? "<healthcheck-id>" : encodeURIComponent(String(argv["healthcheck-id"]))}`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"healthcheck-id": String(argv["healthcheck-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? requireBooleanBodyLiterals(parseBody(argv.body), {
										success: true,
									})
								: compactBody(
										{
											errors: parseObjectArray(argv["errors"], "errors"),
											messages: parseObjectArray(argv["messages"], "messages"),
											result: {
												address: argv["result-address"],
												check_regions: argv["result-check-regions"],
												consecutive_fails: argv["result-consecutive-fails"],
												consecutive_successes:
													argv["result-consecutive-successes"],
												description: argv["result-description"],
												http_config: {
													allow_insecure:
														argv["result-http-config-allow-insecure"],
													expected_body:
														argv["result-http-config-expected-body"],
													expected_codes:
														argv["result-http-config-expected-codes"],
													follow_redirects:
														argv["result-http-config-follow-redirects"],
													header: parseJsonMap(
														argv["result-http-config-header"],
														"result-http-config-header"
													),
													method: argv["result-http-config-method"],
													path: argv["result-http-config-path"],
													port: argv["result-http-config-port"],
												},
												interval: argv["result-interval"],
												name: argv["result-name"],
												retries: argv["result-retries"],
												suspended: argv["result-suspended"],
												tcp_config: {
													method: argv["result-tcp-config-method"],
													port: argv["result-tcp-config-port"],
												},
												timeout: argv["result-timeout"],
												type: argv["result-type"],
											},
											success: argv["success"],
										},
										[["result", "http_config", "header"]],
										["result"]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? requireBooleanBodyLiterals(parseBody(argv.body), {
								success: true,
							})
						: undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							healthcheck_id: argv["healthcheck-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						errors: parseObjectArray(argv["errors"], "errors"),
						messages: parseObjectArray(argv["messages"], "messages"),
						result: {
							address: argv["result-address"],
							check_regions: argv["result-check-regions"],
							consecutive_fails: argv["result-consecutive-fails"],
							consecutive_successes: argv["result-consecutive-successes"],
							description: argv["result-description"],
							http_config: {
								allow_insecure: argv["result-http-config-allow-insecure"],
								expected_body: argv["result-http-config-expected-body"],
								expected_codes: argv["result-http-config-expected-codes"],
								follow_redirects: argv["result-http-config-follow-redirects"],
								header: parseJsonMap(
									argv["result-http-config-header"],
									"result-http-config-header"
								),
								method: argv["result-http-config-method"],
								path: argv["result-http-config-path"],
								port: argv["result-http-config-port"],
							},
							interval: argv["result-interval"],
							name: argv["result-name"],
							retries: argv["result-retries"],
							suspended: argv["result-suspended"],
							tcp_config: {
								method: argv["result-tcp-config-method"],
								port: argv["result-tcp-config-port"],
							},
							timeout: argv["result-timeout"],
							type: argv["result-type"],
						},
						success: argv["success"],
					},
					[["result", "http_config", "header"]],
					["result"]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						healthcheck_id: argv["healthcheck-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
