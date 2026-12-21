import operation from "../../../_operations/magic-transit/sites/lans/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/magic-transit.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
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
		yargs
			.usage(
				"$0 magic-transit sites lans update <lan-id>\n\nUpdate a specific Site LAN."
			)
			.positional("lan-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			"site-id": {
				type: "string",
				description: "Identifier",
				demandOption: true,
			},
			"bond-id": { type: "number", description: "The bond_id field" },
			"ha-link": {
				type: "boolean",
				description:
					"mark true to use this LAN for HA probing. only works for site with HA turned on. only one LAN can be set as the ha_link.",
			},
			"is-breakout": {
				type: "boolean",
				description:
					"mark true to use this LAN for source-based breakout traffic",
			},
			"is-prioritized": {
				type: "boolean",
				description:
					"mark true to use this LAN for source-based prioritized traffic",
			},
			name: { type: "string", description: "The name field" },
			"nat-static-prefix": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			physport: { type: "number", description: "The physport field" },
			"remote-subnets": {
				type: "string",
				description:
					'The remote_subnets field. Provide as a JSON array of objects. Shape: [{"local_alias_prefix": string, "remote_prefix": string}].',
			},
			"routed-subnets": {
				type: "string",
				description:
					'The routed_subnets field. Provide as a JSON array of objects. Shape: [{"next_hop": string, "prefix": string, "nat"?: {...}}]. ? marks optional keys.',
			},
			"static-addressing-address": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			"static-addressing-dhcp-relay-server-addresses": {
				type: "string",
				array: true,
				description: "List of DHCP server IPs.",
			},
			"static-addressing-dhcp-server-dhcp-options": {
				type: "string",
				description:
					'Optional list of custom DHCP options to include in DHCP responses. Only valid when DHCP server is enabled. Provide as a JSON array of objects. Shape: [{"code": number, "type": "text" | "hex" | "ip" | ...more, "value": string}].',
			},
			"static-addressing-dhcp-server-dhcp-pool-end": {
				type: "string",
				description: "A valid IPv4 address.",
			},
			"static-addressing-dhcp-server-dhcp-pool-start": {
				type: "string",
				description: "A valid IPv4 address.",
			},
			"static-addressing-dhcp-server-dns-server": {
				type: "string",
				description: "A valid IPv4 address.",
				deprecated: true,
			},
			"static-addressing-dhcp-server-dns-servers": {
				type: "string",
				array: true,
				description: "The static_addressing.dhcp_server.dns_servers field",
			},
			"static-addressing-dhcp-server-reservations": {
				type: "string",
				description:
					'Mapping of MAC addresses to IP addresses. Provide as a JSON object. Shape: {"<key>": string}.',
			},
			"static-addressing-secondary-address": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			"static-addressing-virtual-address": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			"vlan-tag": {
				type: "number",
				description: "VLAN ID. Use zero for untagged.",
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
		.coerce("bond-id", finiteNumber("--bond-id"))
		.coerce("physport", finiteNumber("--physport"))
		.coerce("vlan-tag", finiteNumber("--vlan-tag"))
		.check((argv) => {
			const groupSet = [
				"static-addressing-address",
				"static-addressing-dhcp-relay-server-addresses",
				"static-addressing-dhcp-server-dhcp-options",
				"static-addressing-dhcp-server-dhcp-pool-end",
				"static-addressing-dhcp-server-dhcp-pool-start",
				"static-addressing-dhcp-server-dns-server",
				"static-addressing-dhcp-server-dns-servers",
				"static-addressing-dhcp-server-reservations",
				"static-addressing-secondary-address",
				"static-addressing-virtual-address",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["static-addressing-address"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --static-addressing-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <lan-id>",
	describe: "Update Site LAN",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit sites lans update",
				classification: {
					safeFlags: ["ha-link", "is-breakout", "is-prioritized", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit sites lans update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/sites/${argv["site-id"] == null ? "<site-id>" : encodeURIComponent(String(argv["site-id"]))}/lans/${argv["lan-id"] == null ? "<lan-id>" : encodeURIComponent(String(argv["lan-id"]))}`,
						pathParams: {
							"site-id": String(argv["site-id"] ?? ""),
							"lan-id": String(argv["lan-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											bond_id: argv["bond-id"],
											ha_link: argv["ha-link"],
											is_breakout: argv["is-breakout"],
											is_prioritized: argv["is-prioritized"],
											name: argv["name"],
											nat: {
												static_prefix: argv["nat-static-prefix"],
											},
											physport: argv["physport"],
											remote_subnets: parseObjectArray(
												argv["remote-subnets"],
												"remote-subnets"
											),
											routed_subnets: parseObjectArray(
												argv["routed-subnets"],
												"routed-subnets"
											),
											static_addressing: {
												address: argv["static-addressing-address"],
												dhcp_relay: {
													server_addresses:
														argv[
															"static-addressing-dhcp-relay-server-addresses"
														],
												},
												dhcp_server: {
													dhcp_options: parseObjectArray(
														argv["static-addressing-dhcp-server-dhcp-options"],
														"static-addressing-dhcp-server-dhcp-options"
													),
													dhcp_pool_end:
														argv["static-addressing-dhcp-server-dhcp-pool-end"],
													dhcp_pool_start:
														argv[
															"static-addressing-dhcp-server-dhcp-pool-start"
														],
													dns_server:
														argv["static-addressing-dhcp-server-dns-server"],
													dns_servers:
														argv["static-addressing-dhcp-server-dns-servers"],
													reservations: parseJsonMap(
														argv["static-addressing-dhcp-server-reservations"],
														"static-addressing-dhcp-server-reservations"
													),
												},
												secondary_address:
													argv["static-addressing-secondary-address"],
												virtual_address:
													argv["static-addressing-virtual-address"],
											},
											vlan_tag: argv["vlan-tag"],
										},
										[["static_addressing", "dhcp_server", "reservations"]]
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							site_id: argv["site-id"],
							lan_id: argv["lan-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						bond_id: argv["bond-id"],
						ha_link: argv["ha-link"],
						is_breakout: argv["is-breakout"],
						is_prioritized: argv["is-prioritized"],
						name: argv["name"],
						nat: {
							static_prefix: argv["nat-static-prefix"],
						},
						physport: argv["physport"],
						remote_subnets: parseObjectArray(
							argv["remote-subnets"],
							"remote-subnets"
						),
						routed_subnets: parseObjectArray(
							argv["routed-subnets"],
							"routed-subnets"
						),
						static_addressing: {
							address: argv["static-addressing-address"],
							dhcp_relay: {
								server_addresses:
									argv["static-addressing-dhcp-relay-server-addresses"],
							},
							dhcp_server: {
								dhcp_options: parseObjectArray(
									argv["static-addressing-dhcp-server-dhcp-options"],
									"static-addressing-dhcp-server-dhcp-options"
								),
								dhcp_pool_end:
									argv["static-addressing-dhcp-server-dhcp-pool-end"],
								dhcp_pool_start:
									argv["static-addressing-dhcp-server-dhcp-pool-start"],
								dns_server: argv["static-addressing-dhcp-server-dns-server"],
								dns_servers: argv["static-addressing-dhcp-server-dns-servers"],
								reservations: parseJsonMap(
									argv["static-addressing-dhcp-server-reservations"],
									"static-addressing-dhcp-server-reservations"
								),
							},
							secondary_address: argv["static-addressing-secondary-address"],
							virtual_address: argv["static-addressing-virtual-address"],
						},
						vlan_tag: argv["vlan-tag"],
					},
					[["static_addressing", "dhcp_server", "reservations"]]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						site_id: argv["site-id"],
						lan_id: argv["lan-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
