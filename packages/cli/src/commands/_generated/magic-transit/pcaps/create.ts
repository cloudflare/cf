import operation from "../../_operations/magic-transit/pcaps/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/magic-transit.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { validateBodyUnions } from "#lib/body-unions.js";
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
			"$0 magic-transit pcaps create\n\nCreate new PCAP request for account."
		),
		{
			"filter-v1-destination-address": {
				type: "string",
				description: "The destination IP address of the packet.",
			},
			"filter-v1-destination-port": {
				type: "number",
				description: "The destination port of the packet.",
			},
			"filter-v1-protocol": {
				type: "number",
				description: "The protocol number of the packet.",
			},
			"filter-v1-source-address": {
				type: "string",
				description: "The source IP address of the packet.",
			},
			"filter-v1-source-port": {
				type: "number",
				description: "The source port of the packet.",
			},
			"offset-time": {
				type: "string",
				description:
					"The RFC 3339 offset timestamp from which to query backwards for packets. Must be within the last 24h. When this field is empty, defaults to time of request.",
			},
			"packet-limit": {
				type: "number",
				description: "The limit of packets contained in a packet capture.",
			},
			system: {
				type: "string",
				description: "The system used to collect packet captures.",
				choices: ["magic-transit"],
			},
			"time-limit": {
				type: "number",
				description: "The packet capture duration in seconds.",
			},
			type: {
				type: "string",
				description:
					"The type of packet capture. `Simple` captures sampled packets, and `full` captures entire payloads and non-sampled packets.",
				choices: ["simple", "full"],
			},
			"byte-limit": {
				type: "number",
				description:
					"The maximum number of bytes to capture. This field only applies to `full` packet captures.",
			},
			"colo-name": {
				type: "string",
				description:
					"The name of the data center used for the packet capture. This can be a specific colo (ord02) or a multi-colo name (ORD). This field only applies to `full` packet captures.",
			},
			"destination-conf": {
				type: "string",
				description:
					"The full URI for the bucket. This field only applies to `full` packet captures.",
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
			"filter-v1-destination-port",
			finiteNumber("--filter-v1-destination-port")
		)
		.coerce("filter-v1-protocol", finiteNumber("--filter-v1-protocol"))
		.coerce("filter-v1-source-port", finiteNumber("--filter-v1-source-port"))
		.coerce("packet-limit", finiteNumber("--packet-limit"))
		.coerce("time-limit", finiteNumber("--time-limit"))
		.coerce("byte-limit", finiteNumber("--byte-limit"));
}

type Args = InferArgs<typeof builder>;
const bodyUnions: Parameters<typeof validateBodyUnions>[1] = [
	{
		path: [],
		alternatives: [
			{
				type: "object",
				properties: {
					filter_v1: {
						type: "object",
						properties: {
							destination_address: { type: "string" },
							destination_port: { type: "number" },
							protocol: { type: "number" },
							source_address: { type: "string" },
							source_port: { type: "number" },
						},
						required: [],
						additionalProperties: false,
					},
					offset_time: { type: "string" },
					packet_limit: { type: "number" },
					system: { enum: ["magic-transit"] },
					time_limit: { type: "number" },
					type: { enum: ["simple", "full"] },
				},
				required: ["packet_limit", "system", "time_limit", "type"],
				additionalProperties: false,
			},
			{
				type: "object",
				properties: {
					byte_limit: { type: "number" },
					colo_name: { type: "string" },
					destination_conf: { type: "string" },
					filter_v1: {
						type: "object",
						properties: {
							destination_address: { type: "string" },
							destination_port: { type: "number" },
							protocol: { type: "number" },
							source_address: { type: "string" },
							source_port: { type: "number" },
						},
						required: [],
						additionalProperties: false,
					},
					packet_limit: { type: "number" },
					system: { enum: ["magic-transit"] },
					time_limit: { type: "number" },
					type: { enum: ["simple", "full"] },
				},
				required: [
					"colo_name",
					"destination_conf",
					"system",
					"time_limit",
					"type",
				],
				additionalProperties: false,
			},
		],
		flags: [
			{
				path: ["filter_v1", "destination_address"],
				name: "--filter-v1-destination-address",
			},
			{
				path: ["filter_v1", "destination_port"],
				name: "--filter-v1-destination-port",
			},
			{ path: ["filter_v1", "protocol"], name: "--filter-v1-protocol" },
			{
				path: ["filter_v1", "source_address"],
				name: "--filter-v1-source-address",
			},
			{ path: ["filter_v1", "source_port"], name: "--filter-v1-source-port" },
			{ path: ["offset_time"], name: "--offset-time" },
			{ path: ["packet_limit"], name: "--packet-limit" },
			{ path: ["system"], name: "--system" },
			{ path: ["time_limit"], name: "--time-limit" },
			{ path: ["type"], name: "--type" },
			{ path: ["byte_limit"], name: "--byte-limit" },
			{ path: ["colo_name"], name: "--colo-name" },
			{ path: ["destination_conf"], name: "--destination-conf" },
		],
	},
];

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create PCAP request",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit pcaps create",
				classification: {
					safeFlags: ["system", "type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit pcaps create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/pcaps`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: validateBodyUnions(
										compactBody({
											filter_v1: {
												destination_address:
													argv["filter-v1-destination-address"],
												destination_port: argv["filter-v1-destination-port"],
												protocol: argv["filter-v1-protocol"],
												source_address: argv["filter-v1-source-address"],
												source_port: argv["filter-v1-source-port"],
											},
											offset_time: argv["offset-time"],
											packet_limit: argv["packet-limit"],
											system: argv["system"],
											time_limit: argv["time-limit"],
											type: argv["type"],
											byte_limit: argv["byte-limit"],
											colo_name: argv["colo-name"],
											destination_conf: argv["destination-conf"],
										}),
										bodyUnions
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
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					filter_v1: {
						destination_address: argv["filter-v1-destination-address"],
						destination_port: argv["filter-v1-destination-port"],
						protocol: argv["filter-v1-protocol"],
						source_address: argv["filter-v1-source-address"],
						source_port: argv["filter-v1-source-port"],
					},
					offset_time: argv["offset-time"],
					packet_limit: argv["packet-limit"],
					system: argv["system"],
					time_limit: argv["time-limit"],
					type: argv["type"],
					byte_limit: argv["byte-limit"],
					colo_name: argv["colo-name"],
					destination_conf: argv["destination-conf"],
				});
				validateBodyUnions(bodyData, bodyUnions);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
