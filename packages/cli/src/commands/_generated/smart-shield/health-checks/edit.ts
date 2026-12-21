import operation from "../../_operations/smart-shield/health-checks/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/smart-shield.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 smart-shield health-checks edit <healthcheck-id>\n\nPatch a configured health check."
			)
			.positional("healthcheck-id", {
				type: "string",
				description: "Identifier.",
				demandOption: true,
			}),
		{
			address: {
				type: "string",
				description:
					"The hostname or IP address of the origin server to run health checks on.",
			},
			"check-regions": {
				type: "string",
				array: true,
				description:
					"A list of regions from which to run health checks. Null means Cloudflare will pick a default region.",
			},
			"consecutive-fails": {
				type: "number",
				description:
					"The number of consecutive fails required from a health check before changing the health to unhealthy.",
				defaultDescription: "1",
			},
			"consecutive-successes": {
				type: "number",
				description:
					"The number of consecutive successes required from a health check before changing the health to healthy.",
				defaultDescription: "1",
			},
			description: {
				type: "string",
				description: "A human-readable description of the health check.",
			},
			"http-config-allow-insecure": {
				type: "boolean",
				description:
					"Do not validate the certificate when the health check uses HTTPS.",
				defaultDescription: "false",
			},
			"http-config-expected-body": {
				type: "string",
				description:
					"A case-insensitive sub-string to look for in the response body. If this string is not found, the origin will be marked as unhealthy.",
			},
			"http-config-expected-codes": {
				type: "string",
				array: true,
				description:
					'The expected HTTP response codes (e.g. "200") or code ranges (e.g. "2xx" for all codes starting with 2) of the health check.',
				defaultDescription: '["200"]',
			},
			"http-config-follow-redirects": {
				type: "boolean",
				description:
					"Follow redirects if the origin returns a 3xx status code.",
				defaultDescription: "false",
			},
			"http-config-header": {
				type: "string",
				description:
					'The HTTP request headers to send in the health check. It is recommended you set a Host header by default. The User-Agent header cannot be overridden. Provide as a JSON object. Shape: {"<key>": [string]}.',
			},
			"http-config-method": {
				type: "string",
				description: "The HTTP method to use for the health check.",
				choices: ["GET", "HEAD"],
				defaultDescription: '"GET"',
			},
			"http-config-path": {
				type: "string",
				description: "The endpoint path to health check against.",
				defaultDescription: '"/"',
			},
			"http-config-port": {
				type: "number",
				description:
					"Port number to connect to for the health check. Defaults to 80 if type is HTTP or 443 if type is HTTPS.",
				defaultDescription: "80",
			},
			interval: {
				type: "number",
				description:
					"The interval between each health check. Shorter intervals may give quicker notifications if the origin status changes, but will increase load on the origin as we check from multiple locations.",
				defaultDescription: "60",
			},
			name: {
				type: "string",
				description:
					"A short name to identify the health check. Only alphanumeric characters, hyphens and underscores are allowed.",
			},
			retries: {
				type: "number",
				description:
					"The number of retries to attempt in case of a timeout before marking the origin as unhealthy. Retries are attempted immediately.",
				defaultDescription: "2",
			},
			suspended: {
				type: "boolean",
				description: "If suspended, no health checks are sent to the origin.",
				defaultDescription: "false",
			},
			"tcp-config-method": {
				type: "string",
				description: "The TCP connection method to use for the health check.",
				choices: ["connection_established"],
				defaultDescription: '"connection_established"',
			},
			"tcp-config-port": {
				type: "number",
				description:
					"Port number to connect to for the health check. Defaults to 80.",
				defaultDescription: "80",
			},
			timeout: {
				type: "number",
				description:
					"The timeout (in seconds) before marking the health check as failed.",
				defaultDescription: "5",
			},
			type: {
				type: "string",
				description:
					"The protocol to use for the health check. Currently supported protocols are 'HTTP', 'HTTPS' and 'TCP'.",
				defaultDescription: '"HTTP"',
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
		.coerce("consecutive-fails", finiteNumber("--consecutive-fails"))
		.coerce("consecutive-successes", finiteNumber("--consecutive-successes"))
		.coerce("http-config-port", finiteNumber("--http-config-port"))
		.coerce("interval", finiteNumber("--interval"))
		.coerce("retries", finiteNumber("--retries"))
		.coerce("tcp-config-port", finiteNumber("--tcp-config-port"))
		.coerce("timeout", finiteNumber("--timeout"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <healthcheck-id>",
	describe: "Patch Health Check",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "smart-shield health-checks edit",
				classification: {
					safeFlags: [
						"http-config-allow-insecure",
						"http-config-follow-redirects",
						"http-config-method",
						"suspended",
						"tcp-config-method",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["address"] === undefined) {
						argv["address"] = await promptForRequiredField(
							"address",
							"The hostname or IP address of the origin server to run health checks on."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"A short name to identify the health check. Only alphanumeric characters, hyphens and underscores are allowed."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf smart-shield health-checks edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/smart_shield/healthchecks/${argv["healthcheck-id"] == null ? "<healthcheck-id>" : encodeURIComponent(String(argv["healthcheck-id"]))}`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"healthcheck-id": String(argv["healthcheck-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											address: argv["address"],
											check_regions: argv["check-regions"],
											consecutive_fails: argv["consecutive-fails"],
											consecutive_successes: argv["consecutive-successes"],
											description: argv["description"],
											http_config: {
												allow_insecure: argv["http-config-allow-insecure"],
												expected_body: argv["http-config-expected-body"],
												expected_codes: argv["http-config-expected-codes"],
												follow_redirects: argv["http-config-follow-redirects"],
												header: parseJsonMap(
													argv["http-config-header"],
													"http-config-header"
												),
												method: argv["http-config-method"],
												path: argv["http-config-path"],
												port: argv["http-config-port"],
											},
											interval: argv["interval"],
											name: argv["name"],
											retries: argv["retries"],
											suspended: argv["suspended"],
											tcp_config: {
												method: argv["tcp-config-method"],
												port: argv["tcp-config-port"],
											},
											timeout: argv["timeout"],
											type: argv["type"],
										},
										[["http_config", "header"]]
									),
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
						address: argv["address"],
						check_regions: argv["check-regions"],
						consecutive_fails: argv["consecutive-fails"],
						consecutive_successes: argv["consecutive-successes"],
						description: argv["description"],
						http_config: {
							allow_insecure: argv["http-config-allow-insecure"],
							expected_body: argv["http-config-expected-body"],
							expected_codes: argv["http-config-expected-codes"],
							follow_redirects: argv["http-config-follow-redirects"],
							header: parseJsonMap(
								argv["http-config-header"],
								"http-config-header"
							),
							method: argv["http-config-method"],
							path: argv["http-config-path"],
							port: argv["http-config-port"],
						},
						interval: argv["interval"],
						name: argv["name"],
						retries: argv["retries"],
						suspended: argv["suspended"],
						tcp_config: {
							method: argv["tcp-config-method"],
							port: argv["tcp-config-port"],
						},
						timeout: argv["timeout"],
						type: argv["type"],
					},
					[["http_config", "header"]]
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
