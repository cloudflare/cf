import operation from "../../_operations/diagnostics/traceroutes/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/diagnostics.ts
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
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 diagnostics traceroutes create\n\nRun traceroutes from Cloudflare colos."
		),
		{
			colos: {
				type: "string",
				array: true,
				description:
					"If no source colo names specified, all colos will be used. China colos are unavailable for traceroutes.",
			},
			"options-max-ttl": {
				type: "number",
				description: "Max TTL.",
				defaultDescription: "15",
			},
			"options-packet-type": {
				type: "string",
				description: "Type of packet sent.",
				choices: ["icmp", "tcp", "udp", "gre", "gre+icmp"],
				defaultDescription: '"icmp"',
			},
			"options-packets-per-ttl": {
				type: "number",
				description: "Number of packets sent at each TTL.",
				defaultDescription: "3",
			},
			"options-port": {
				type: "number",
				description:
					"For UDP and TCP, specifies the destination port. For ICMP, specifies the initial ICMP sequence value. Default value 0 will choose the best value to use for each protocol.",
				defaultDescription: "0",
			},
			"options-wait-time": {
				type: "number",
				description:
					"Set the time (in seconds) to wait for a response to a probe.",
				defaultDescription: "1",
			},
			targets: {
				type: "string",
				array: true,
				description: "The targets field",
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
		.coerce("options-max-ttl", finiteNumber("--options-max-ttl"))
		.coerce(
			"options-packets-per-ttl",
			finiteNumber("--options-packets-per-ttl")
		)
		.coerce("options-port", finiteNumber("--options-port"))
		.coerce("options-wait-time", finiteNumber("--options-wait-time"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Traceroute",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "diagnostics traceroutes create",
				classification: {
					safeFlags: ["options-packet-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["targets"] === undefined) {
						throw new Error(
							"--targets is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf diagnostics traceroutes create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/diagnostics/traceroute`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										colos: argv["colos"],
										options: {
											max_ttl: argv["options-max-ttl"],
											packet_type: argv["options-packet-type"],
											packets_per_ttl: argv["options-packets-per-ttl"],
											port: argv["options-port"],
											wait_time: argv["options-wait-time"],
										},
										targets: argv["targets"],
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
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					colos: argv["colos"],
					options: {
						max_ttl: argv["options-max-ttl"],
						packet_type: argv["options-packet-type"],
						packets_per_ttl: argv["options-packets-per-ttl"],
						port: argv["options-port"],
						wait_time: argv["options-wait-time"],
					},
					targets: argv["targets"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
