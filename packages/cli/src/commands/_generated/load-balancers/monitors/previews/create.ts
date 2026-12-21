import operation from "../../../_operations/load-balancers/monitors/previews/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/load-balancers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 load-balancers monitors previews create <monitor-id>\n\nPreview pools using the specified monitor with provided monitor details. The returned preview_id can be used in the preview endpoint to retrieve the results."
			)
			.positional("monitor-id", {
				type: "string",
				description: "Monitor ID",
				demandOption: true,
			}),
		{
			"allow-insecure": {
				type: "boolean",
				description:
					"Do not validate the certificate when monitor use HTTPS. This parameter is currently only valid for HTTP and HTTPS monitors.",
				defaultDescription: "false",
			},
			"consecutive-down": {
				type: "number",
				description:
					"To be marked unhealthy the monitored origin must fail this healthcheck N consecutive times.",
			},
			"consecutive-up": {
				type: "number",
				description:
					"To be marked healthy the monitored origin must pass this healthcheck N consecutive times.",
			},
			description: {
				type: "string",
				description: "Object description.",
				defaultDescription: '""',
			},
			"expected-body": {
				type: "string",
				description:
					"A case-insensitive sub-string to look for in the response body. If this string is not found, the origin will be marked as unhealthy. This parameter is only valid for HTTP and HTTPS monitors.",
				defaultDescription: '""',
			},
			"expected-codes": {
				type: "string",
				description:
					"The expected HTTP response code or code range of the health check. This parameter is only valid for HTTP and HTTPS monitors.",
				defaultDescription: '""',
			},
			"follow-redirects": {
				type: "boolean",
				description:
					"Follow redirects if returned by the origin. This parameter is only valid for HTTP and HTTPS monitors.",
				defaultDescription: "false",
			},
			header: {
				type: "string",
				description:
					'The HTTP request headers to send in the health check. It is recommended you set a Host header by default. The User-Agent header cannot be overridden. This parameter is only valid for HTTP and HTTPS monitors. Provide as a JSON object. Shape: {"<key>": [string]}.',
			},
			interval: {
				type: "number",
				description:
					"The interval between each health check. Shorter intervals may improve failover time, but will increase load on the origins as we check from multiple locations.",
				defaultDescription: "60",
			},
			method: {
				type: "string",
				description:
					"The method to use for the health check. This defaults to 'GET' for HTTP/HTTPS based checks and 'connection_established' for TCP based health checks.",
			},
			path: {
				type: "string",
				description:
					"The endpoint path you want to conduct a health check against. This parameter is only valid for HTTP and HTTPS monitors.",
			},
			port: {
				type: "number",
				description:
					"The port number to connect to for the health check. Required for TCP, UDP, and SMTP checks. HTTP and HTTPS checks should only define the port when using a non-standard port (HTTP: default 80, HTTPS: default 443).",
			},
			"probe-zone": {
				type: "string",
				description:
					"Assign this monitor to emulate the specified zone while probing. This parameter is only valid for HTTP and HTTPS monitors.",
				defaultDescription: '""',
			},
			retries: {
				type: "number",
				description:
					"The number of retries to attempt in case of a timeout before marking the origin as unhealthy. Retries are attempted immediately.",
				defaultDescription: "2",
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
					"The protocol to use for the health check. Currently supported protocols are 'HTTP','HTTPS', 'TCP', 'ICMP-PING', 'UDP-ICMP', and 'SMTP'.",
				choices: ["http", "https", "tcp", "udp_icmp", "icmp_ping", "smtp"],
				defaultDescription: '"http"',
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
		.coerce("consecutive-down", finiteNumber("--consecutive-down"))
		.coerce("consecutive-up", finiteNumber("--consecutive-up"))
		.coerce("interval", finiteNumber("--interval"))
		.coerce("port", finiteNumber("--port"))
		.coerce("retries", finiteNumber("--retries"))
		.coerce("timeout", finiteNumber("--timeout"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <monitor-id>",
	describe: "Preview Monitor",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "load-balancers monitors previews create",
				classification: {
					safeFlags: ["allow-insecure", "follow-redirects", "type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf load-balancers monitors previews create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/load_balancers/monitors/${argv["monitor-id"] == null ? "<monitor-id>" : encodeURIComponent(String(argv["monitor-id"]))}/preview`,
						pathParams: { "monitor-id": String(argv["monitor-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											allow_insecure: argv["allow-insecure"],
											consecutive_down: argv["consecutive-down"],
											consecutive_up: argv["consecutive-up"],
											description: argv["description"],
											expected_body: argv["expected-body"],
											expected_codes: argv["expected-codes"],
											follow_redirects: argv["follow-redirects"],
											header: parseJsonMap(argv["header"], "header"),
											interval: argv["interval"],
											method: argv["method"],
											path: argv["path"],
											port: argv["port"],
											probe_zone: argv["probe-zone"],
											retries: argv["retries"],
											timeout: argv["timeout"],
											type: argv["type"],
										},
										[["header"]]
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
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							monitor_id: argv["monitor-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						allow_insecure: argv["allow-insecure"],
						consecutive_down: argv["consecutive-down"],
						consecutive_up: argv["consecutive-up"],
						description: argv["description"],
						expected_body: argv["expected-body"],
						expected_codes: argv["expected-codes"],
						follow_redirects: argv["follow-redirects"],
						header: parseJsonMap(argv["header"], "header"),
						interval: argv["interval"],
						method: argv["method"],
						path: argv["path"],
						port: argv["port"],
						probe_zone: argv["probe-zone"],
						retries: argv["retries"],
						timeout: argv["timeout"],
						type: argv["type"],
					},
					[["header"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						monitor_id: argv["monitor-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
