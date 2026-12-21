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
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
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
				"$0 magic-transit cf-interconnects update <cf-interconnect-id>\n\nUpdates a specific interconnect associated with an account. Use `?validate_only=true` as an optional query parameter to only run validation without persisting changes."
			)
			.positional("cf-interconnect-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			"x-magic-new-hc-target": {
				type: "string",
				description:
					"If true, the health check target in the request and response bodies will be presented using the new object format. Defaults to false.",
			},
			"automatic-return-routing": {
				type: "boolean",
				description:
					"True if automatic stateful return routing should be enabled for a tunnel, false otherwise. Requires the `coupler_integration` account flag to be enabled; requests setting this to `true` without that flag will be rejected.",
				defaultDescription: "false",
			},
			"bgp-as-no": {
				type: "number",
				description: "Deprecated. Use customer_asn.",
				deprecated: true,
			},
			"bgp-cloudflare-endpoint": {
				type: "string",
				description: "Read-only for v1.5; derived from interface_address.",
				deprecated: true,
			},
			"bgp-customer-asn": {
				type: "number",
				description: "ASN used on the customer end of the BGP session.",
			},
			"bgp-customer-endpoint": {
				type: "string",
				description: "Read-only for v1.5; derived from interface_address.",
				deprecated: true,
			},
			"bgp-export-filter-id": {
				type: "string",
				description:
					"ID of the BGP filter profile applied to routes advertised to the customer.",
			},
			"bgp-extra-prefixes": {
				type: "string",
				array: true,
				description:
					"IPv4 prefixes in this list will be advertised to the customer device, in addition to the routes in the Magic\nrouting table. Each entry must be a network address in CIDR notation with no host bits set (for example\n`192.0.2.0/24`, not `192.0.2.1/24`) and must not repeat another entry.\n",
			},
			"bgp-import-filter-id": {
				type: "string",
				description:
					"ID of the BGP filter profile applied to routes received from the customer.",
			},
			"bgp-md5-key": {
				type: "string",
				description:
					"MD5 key to use for session authentication.\n\nNote that *this is not a security measure*. MD5 is not a valid security mechanism, and the\nkey is not treated as a secret value. This is *only* supported for preventing\nmisconfiguration, not for defending against malicious attacks.\n\nThe MD5 key, if set, must be of non-zero length and consist only of the following types of\ncharacter:\n\n* ASCII alphanumerics: `[a-zA-Z0-9]`\n* Special characters in the set `'!@#$%^&*()+[]{}<>/.,;:_-~`= \\|`\n\nIn other words, MD5 keys may contain any printable ASCII character aside from newline (0x0A),\nquotation mark (`\"`), vertical tab (0x0B), carriage return (0x0D), tab (0x09), form feed\n(0x0C), and the question mark (`?`). Requests specifying an MD5 key with one or more of\nthese disallowed characters will be rejected.",
			},
			description: {
				type: "string",
				description: "An optional description of the interconnect.",
			},
			"gre-cloudflare-endpoint": {
				type: "string",
				description:
					"The IP address assigned to the Cloudflare side of the GRE tunnel created as part of the Interconnect.",
			},
			"health-check-enabled": {
				type: "boolean",
				description: "Determines whether to run healthchecks for a tunnel.",
				defaultDescription: "true",
			},
			"health-check-rate": {
				type: "string",
				description:
					"How frequent the health check is run. The default value is `mid`.",
				choices: ["low", "mid", "high"],
				defaultDescription: '"mid"',
			},
			"health-check-target-saved": {
				type: "string",
				description:
					"The saved health check target. Setting the value to the empty string indicates that the calculated default value will be used.",
			},
			"health-check-type": {
				type: "string",
				description:
					"The type of healthcheck to run, reply or request. The default value is `reply`.",
				choices: ["reply", "request"],
				defaultDescription: '"reply"',
			},
			"health-check-direction": {
				type: "string",
				description:
					"The direction of the flow of the healthcheck. Either unidirectional, where the probe comes to you via the interconnect and the result comes back to Cloudflare via the open Internet, or bidirectional where both the probe and result come and go via the interconnect.",
				choices: ["unidirectional", "bidirectional"],
				defaultDescription: '"unidirectional"',
			},
			"health-check-source": {
				type: "string",
				description:
					"The source IPv4 address used for bidirectional health checks. Supported only for version 1.5 interconnects. It is required when `direction` is `bidirectional` and must be omitted (and is cleared) when `direction` is `unidirectional`. The address must be within RFC1918 space, the approved link-local range 169.254.240.0/20, or the Cloudflare reserved range 198.41.199.224/27.",
			},
			"interface-address": {
				type: "string",
				description:
					"The IPv4 interface address for the interconnect. For MPLS Interconnects,\nuse a /30 or /31 prefix. For GRE Interconnects, a /30 or /31 prefix\nmay be used. Version 1.5 interconnects require a /31 prefix and may\nalso use a prefix from the account's authorized prefixes; otherwise,\nselect the subnet from RFC 1918 or the approved link-local ranges.\n",
			},
			"interface-address6": {
				type: "string",
				description:
					"A 127 bit IPV6 prefix from within the virtual_subnet6 prefix space with the address being the first IP of the subnet and not same as the address of virtual_subnet6. Eg if virtual_subnet6 is 2606:54c1:7:0:a9fe:12d2::/127 , interface_address6 could be 2606:54c1:7:0:a9fe:12d2:1:200/127",
			},
			mtu: {
				type: "number",
				description:
					"The Maximum Transmission Unit (MTU) in bytes for the interconnect. The minimum value is 576.",
				defaultDescription: "1476",
			},
			name: {
				type: "string",
				description:
					"The name of the interconnect. The name cannot share a name with other tunnels.",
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
		.coerce("bgp-as-no", finiteNumber("--bgp-as-no"))
		.coerce("bgp-customer-asn", finiteNumber("--bgp-customer-asn"))
		.coerce("mtu", finiteNumber("--mtu"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <cf-interconnect-id>",
	describe: "Update interconnect",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit cf-interconnects update",
				classification: {
					safeFlags: [
						"automatic-return-routing",
						"health-check-enabled",
						"health-check-rate",
						"health-check-type",
						"health-check-direction",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["x-magic-new-hc-target"] !== undefined)
					headers["x-magic-new-hc-target"] = String(
						argv["x-magic-new-hc-target"]
					);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit cf-interconnects update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/cf_interconnects/${argv["cf-interconnect-id"] == null ? "<cf-interconnect-id>" : encodeURIComponent(String(argv["cf-interconnect-id"]))}`,
						pathParams: {
							"cf-interconnect-id": String(argv["cf-interconnect-id"] ?? ""),
						},
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										automatic_return_routing: argv["automatic-return-routing"],
										bgp: {
											as_no: argv["bgp-as-no"],
											cloudflare_endpoint: argv["bgp-cloudflare-endpoint"],
											customer_asn: argv["bgp-customer-asn"],
											customer_endpoint: argv["bgp-customer-endpoint"],
											export_filter_id: argv["bgp-export-filter-id"],
											extra_prefixes: argv["bgp-extra-prefixes"],
											import_filter_id: argv["bgp-import-filter-id"],
											md5_key: argv["bgp-md5-key"],
										},
										description: argv["description"],
										gre: {
											cloudflare_endpoint: argv["gre-cloudflare-endpoint"],
										},
										health_check: {
											enabled: argv["health-check-enabled"],
											rate: argv["health-check-rate"],
											target: {
												saved: argv["health-check-target-saved"],
											},
											type: argv["health-check-type"],
											direction: argv["health-check-direction"],
											source: argv["health-check-source"],
										},
										interface_address: argv["interface-address"],
										interface_address6: argv["interface-address6"],
										mtu: argv["mtu"],
										name: argv["name"],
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
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/magic/cf_interconnects/${encodeURIComponent(String(argv["cf-interconnect-id"]))}`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["automatic-return-routing"] !== undefined)
					setNestedValue(
						bodyData,
						["automatic_return_routing"],
						argv["automatic-return-routing"]
					);
				if (argv["bgp-as-no"] !== undefined)
					setNestedValue(bodyData, ["bgp", "as_no"], argv["bgp-as-no"]);
				if (argv["bgp-cloudflare-endpoint"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "cloudflare_endpoint"],
						argv["bgp-cloudflare-endpoint"]
					);
				if (argv["bgp-customer-asn"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "customer_asn"],
						argv["bgp-customer-asn"]
					);
				if (argv["bgp-customer-endpoint"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "customer_endpoint"],
						argv["bgp-customer-endpoint"]
					);
				if (argv["bgp-export-filter-id"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "export_filter_id"],
						argv["bgp-export-filter-id"]
					);
				if (argv["bgp-extra-prefixes"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "extra_prefixes"],
						argv["bgp-extra-prefixes"]
					);
				if (argv["bgp-import-filter-id"] !== undefined)
					setNestedValue(
						bodyData,
						["bgp", "import_filter_id"],
						argv["bgp-import-filter-id"]
					);
				if (argv["bgp-md5-key"] !== undefined)
					setNestedValue(bodyData, ["bgp", "md5_key"], argv["bgp-md5-key"]);
				if (argv["description"] !== undefined)
					setNestedValue(bodyData, ["description"], argv["description"]);
				if (argv["gre-cloudflare-endpoint"] !== undefined)
					setNestedValue(
						bodyData,
						["gre", "cloudflare_endpoint"],
						argv["gre-cloudflare-endpoint"]
					);
				if (argv["health-check-enabled"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "enabled"],
						argv["health-check-enabled"]
					);
				if (argv["health-check-rate"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "rate"],
						argv["health-check-rate"]
					);
				if (argv["health-check-target-saved"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "target", "saved"],
						argv["health-check-target-saved"]
					);
				if (argv["health-check-type"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "type"],
						argv["health-check-type"]
					);
				if (argv["health-check-direction"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "direction"],
						argv["health-check-direction"]
					);
				if (argv["health-check-source"] !== undefined)
					setNestedValue(
						bodyData,
						["health_check", "source"],
						argv["health-check-source"]
					);
				if (argv["interface-address"] !== undefined)
					setNestedValue(
						bodyData,
						["interface_address"],
						argv["interface-address"]
					);
				if (argv["interface-address6"] !== undefined)
					setNestedValue(
						bodyData,
						["interface_address6"],
						argv["interface-address6"]
					);
				if (argv["mtu"] !== undefined)
					setNestedValue(bodyData, ["mtu"], argv["mtu"]);
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/magic/cf_interconnects/${encodeURIComponent(String(argv["cf-interconnect-id"]))}`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
