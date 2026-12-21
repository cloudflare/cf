import operation from "../../_operations/spectrum/apps/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/spectrum.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseScalarValue } from "#lib/body-parser.js";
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
				"$0 spectrum apps update <app-id>\n\nUpdates a previously existing application's configuration that uses a name for the origin."
			)
			.positional("app-id", {
				type: "string",
				description: "App identifier.",
				demandOption: true,
			}),
		{
			"argo-smart-routing": {
				type: "boolean",
				description:
					'Enables Argo Smart Routing for this application.\nNotes: Only available for TCP or UDP applications with traffic_type set to "direct".',
				defaultDescription: "false",
			},
			"dns-name": {
				type: "string",
				description:
					"The name of the DNS record associated with the application.",
			},
			"dns-type": {
				type: "string",
				description: "The type of DNS record associated with the application.",
				choices: ["CNAME", "ADDRESS"],
			},
			"edge-alpn-protocols": {
				type: "string",
				array: true,
				description:
					'ALPN protocol IDs the edge offers on client TLS connections, in preference order, for example `["h2"]` for gRPC or `["postgresql"]` for PostgreSQL direct TLS. When set, clients that offer none of these protocols, or no ALPN at all, are disconnected. Empty means no ALPN.\nNotes: Requires tls "flexible", "full" or "strict", and is not available with traffic_type "ftp". IDs are case-sensitive and unique, each 1 to 255 bytes; the list encodes to at most 65535 bytes, counting each ID plus one length byte.',
			},
			"edge-ips-connectivity": {
				type: "string",
				description:
					"The IP versions supported for inbound connections on Spectrum anycast IPs.",
				choices: ["all", "ipv4", "ipv6"],
			},
			"edge-ips-type": {
				type: "string",
				description:
					"Variant descriptions:\n- `dynamic`: The type of edge IP configuration specified. Dynamically allocated edge IPs use Spectrum anycast IPs in accordance with the connectivity you specify. Only valid with CNAME DNS names.\n- `static`: The type of edge IP configuration specified. Statically allocated edge IPs use customer IPs in accordance with the ips array you specify. Only valid with ADDRESS DNS names.",
				choices: ["dynamic", "static"],
			},
			"edge-ips-ips": {
				type: "string",
				array: true,
				description:
					"The array of customer owned IPs we broadcast via anycast for this hostname and application.",
			},
			"ip-firewall": {
				type: "boolean",
				description:
					"Enables IP Access Rules for this application.\nNotes: Only available for TCP applications.",
				defaultDescription: "false",
			},
			"origin-direct": {
				type: "string",
				array: true,
				description:
					"List of origin IP addresses. Array may contain multiple IP addresses for load balancing.",
			},
			"origin-dns-name": {
				type: "string",
				description: "The name of the DNS record associated with the origin.",
			},
			"origin-dns-ttl": {
				type: "number",
				description: "The TTL of our resolution of your DNS record in seconds.",
			},
			"origin-dns-type": {
				type: "string",
				description:
					'The type of DNS record associated with the origin. "" is used to specify a combination of A/AAAA records.',
				choices: ["A", "AAAA", "SRV"],
			},
			"origin-port": {
				type: "string",
				description:
					'The destination port at the origin. Only specified in conjunction with origin_dns. May use an integer to specify a single origin port, for example `1000`, or a string to specify a range of origin ports, for example `"1000-2000"`.\nNotes: If specifying a port range, the number of ports in the range must match the number of ports specified in the "protocol" field. Accepts a JSON scalar or plain string.',
			},
			"origin-worker-id": {
				type: "string",
				description:
					'Optional Worker script tag (worker ID) to use as the application\'s origin. Requires traffic_type "worker"; mutually exclusive with origin_direct, origin_dns, origin_port, proxy_protocol, and argo_smart_routing. For TCP applications, tls may be "off" or "flexible"; UDP applications require tls "off".',
			},
			protocol: {
				type: "string",
				description:
					'The port configuration at Cloudflare\'s edge. May specify a single port, for example `"tcp/1000"`, or a range of ports, for example `"tcp/1000-2000"`.',
			},
			"proxy-protocol": {
				type: "string",
				description:
					"Enables Proxy Protocol to the origin. Refer to [Enable Proxy protocol](https://developers.cloudflare.com/spectrum/getting-started/proxy-protocol/) for implementation details on PROXY Protocol V1, PROXY Protocol V2, and Simple Proxy Protocol.",
				choices: ["off", "v1", "v2", "simple"],
				defaultDescription: '"off"',
			},
			tls: {
				type: "string",
				description:
					"The type of TLS termination associated with the application.",
				choices: ["off", "flexible", "full", "strict"],
				defaultDescription: '"off"',
			},
			"traffic-type": {
				type: "string",
				description:
					'Variant descriptions:\n- `direct`, `http`, `https`, `worker`: Determines how data travels from the edge to your origin. When set to "direct", Spectrum will send traffic directly to your origin, and the application\'s type is derived from the `protocol`. When set to "http" or "https", Spectrum will apply Cloudflare\'s HTTP/HTTPS features as it sends traffic to your origin, and the application type matches this property exactly. When set to "worker", traffic is sent to the Worker specified by `origin_worker_id`.\n- `direct`, `worker`: Determines how traffic is sent to the origin. If absent, defaults to "direct". Direct mode uses origin_direct. Worker mode requires origin_worker_id, TCP or UDP with a single port, and CNAME DNS; origin_worker_id and origin_direct are mutually exclusive. A PAYG zone may have at most one Worker application per transport (one TCP and one UDP); creating another for the same transport, or converting another application to Worker while that quota is full, is rejected with error code 11034 and HTTP status 400.',
				choices: ["direct", "http", "https", "worker"],
				defaultDescription: '"direct"',
			},
			"virtual-network-id": {
				type: "string",
				description:
					"Optional UUID of a virtual network for routing origin traffic through tunnel virtual networks.",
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
		.coerce("origin-dns-ttl", finiteNumber("--origin-dns-ttl"))
		.implies("argo-smart-routing", ["traffic-type"])
		.implies("edge-alpn-protocols", ["traffic-type"])
		.implies("edge-ips-connectivity", ["traffic-type"])
		.implies("edge-ips-type", ["traffic-type"])
		.implies("edge-ips-ips", ["traffic-type"])
		.implies("ip-firewall", ["traffic-type"])
		.implies("origin-dns-name", ["traffic-type"])
		.implies("origin-dns-ttl", ["traffic-type"])
		.implies("origin-dns-type", ["traffic-type"])
		.implies("origin-port", ["traffic-type"])
		.implies("proxy-protocol", ["traffic-type"])
		.implies("tls", ["traffic-type"])
		.implies("virtual-network-id", ["traffic-type"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <app-id>",
	describe:
		"Update Spectrum application configuration using a name for the origin",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "spectrum apps update",
				classification: {
					safeFlags: [
						"argo-smart-routing",
						"dns-type",
						"edge-ips-connectivity",
						"edge-ips-type",
						"ip-firewall",
						"origin-dns-type",
						"proxy-protocol",
						"tls",
						"traffic-type",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["protocol"] === undefined) {
						argv["protocol"] = await promptForRequiredField(
							"protocol",
							'The port configuration at Cloudflare\'s edge. May specify a single port, for example \`"tcp/1000"\`, or a range of ports, for example \`"tcp/1000-2000"\`.'
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf spectrum apps update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/spectrum/apps/${argv["app-id"] == null ? "<app-id>" : encodeURIComponent(String(argv["app-id"]))}`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"app-id": String(argv["app-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										argo_smart_routing: argv["argo-smart-routing"],
										dns: {
											name: argv["dns-name"],
											type: argv["dns-type"],
										},
										edge_alpn_protocols: argv["edge-alpn-protocols"],
										edge_ips: {
											connectivity: argv["edge-ips-connectivity"],
											type: argv["edge-ips-type"],
											ips: argv["edge-ips-ips"],
										},
										ip_firewall: argv["ip-firewall"],
										origin_direct: argv["origin-direct"],
										origin_dns: {
											name: argv["origin-dns-name"],
											ttl: argv["origin-dns-ttl"],
											type: argv["origin-dns-type"],
										},
										origin_port: parseScalarValue(
											argv["origin-port"],
											"origin-port"
										),
										origin_worker_id: argv["origin-worker-id"],
										protocol: argv["protocol"],
										proxy_protocol: argv["proxy-protocol"],
										tls: argv["tls"],
										traffic_type: argv["traffic-type"],
										virtual_network_id: argv["virtual-network-id"],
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
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							app_id: argv["app-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					argo_smart_routing: argv["argo-smart-routing"],
					dns: {
						name: argv["dns-name"],
						type: argv["dns-type"],
					},
					edge_alpn_protocols: argv["edge-alpn-protocols"],
					edge_ips: {
						connectivity: argv["edge-ips-connectivity"],
						type: argv["edge-ips-type"],
						ips: argv["edge-ips-ips"],
					},
					ip_firewall: argv["ip-firewall"],
					origin_direct: argv["origin-direct"],
					origin_dns: {
						name: argv["origin-dns-name"],
						ttl: argv["origin-dns-ttl"],
						type: argv["origin-dns-type"],
					},
					origin_port: parseScalarValue(argv["origin-port"], "origin-port"),
					origin_worker_id: argv["origin-worker-id"],
					protocol: argv["protocol"],
					proxy_protocol: argv["proxy-protocol"],
					tls: argv["tls"],
					traffic_type: argv["traffic-type"],
					virtual_network_id: argv["virtual-network-id"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						app_id: argv["app-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
