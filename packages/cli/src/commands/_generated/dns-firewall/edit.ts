import operation from "../_operations/dns-firewall/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/dns-firewall.ts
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
		yargs
			.usage(
				"$0 dns-firewall edit <dns-firewall-id>\n\nModify the configuration of a DNS Firewall cluster"
			)
			.positional("dns-firewall-id", {
				type: "string",
				description: "Identifier.",
				demandOption: true,
			}),
		{
			"attack-mitigation-enabled": {
				type: "boolean",
				description:
					"When enabled, automatically mitigate random-prefix attacks to protect upstream DNS servers",
			},
			"attack-mitigation-only-when-upstream-unhealthy": {
				type: "boolean",
				description:
					"Only mitigate attacks when upstream servers seem unhealthy",
				defaultDescription: "true",
			},
			"deprecate-any-requests": {
				type: "boolean",
				description: "Whether to refuse to answer queries for the ANY type",
			},
			"ecs-fallback": {
				type: "boolean",
				description:
					"Whether to forward client IP (resolver) subnet if no EDNS Client Subnet is sent",
			},
			"maximum-cache-ttl": {
				type: "number",
				description:
					"By default, Cloudflare attempts to cache responses for as long as\nindicated by the TTL received from upstream nameservers. This setting\nsets an upper bound on this duration. For caching purposes, higher TTLs\nwill be decreased to the maximum value defined by this setting.\n\nThis setting does not affect the TTL value in the DNS response\nCloudflare returns to clients. Cloudflare will always forward the TTL\nvalue received from upstream nameservers.\n",
				defaultDescription: "900",
			},
			"minimum-cache-ttl": {
				type: "number",
				description:
					"By default, Cloudflare attempts to cache responses for as long as\nindicated by the TTL received from upstream nameservers. This setting\nsets a lower bound on this duration. For caching purposes, lower TTLs\nwill be increased to the minimum value defined by this setting.\n\nThis setting does not affect the TTL value in the DNS response\nCloudflare returns to clients. Cloudflare will always forward the TTL\nvalue received from upstream nameservers.\n\nNote that, even with this setting, there is no guarantee that a\nresponse will be cached for at least the specified duration. Cached\nresponses may be removed earlier for capacity or other operational\nreasons.\n",
				defaultDescription: "60",
			},
			name: { type: "string", description: "DNS Firewall cluster name" },
			"negative-cache-ttl": {
				type: "number",
				description:
					"This setting controls how long DNS Firewall should cache negative\nresponses (e.g., NXDOMAIN) from the upstream servers.\n\nThis setting does not affect the TTL value in the DNS response\nCloudflare returns to clients. Cloudflare will always forward the TTL\nvalue received from upstream nameservers.\n",
			},
			ratelimit: {
				type: "number",
				description:
					"Maximum number of DNS queries per second that will be forwarded to your upstream nameservers. The limit is enforced per server, where each server receives a fraction of the configured value. The actual aggregate rate for a data center may vary depending on how many servers are present. Responses served from cache do not count toward this limit. Set to null to disable rate limiting.",
			},
			retries: {
				type: "number",
				description:
					"Number of retries for fetching DNS responses from upstream nameservers (not counting the initial attempt)",
				defaultDescription: "2",
			},
			"upstream-ips": {
				type: "string",
				array: true,
				description: "The upstream_ips field",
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
		.coerce("maximum-cache-ttl", finiteNumber("--maximum-cache-ttl"))
		.coerce("minimum-cache-ttl", finiteNumber("--minimum-cache-ttl"))
		.coerce("negative-cache-ttl", finiteNumber("--negative-cache-ttl"))
		.coerce("ratelimit", finiteNumber("--ratelimit"))
		.coerce("retries", finiteNumber("--retries"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <dns-firewall-id>",
	describe: "Update DNS Firewall Cluster",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "dns-firewall edit",
				classification: {
					safeFlags: [
						"attack-mitigation-enabled",
						"attack-mitigation-only-when-upstream-unhealthy",
						"deprecate-any-requests",
						"ecs-fallback",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf dns-firewall edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dns_firewall/${argv["dns-firewall-id"] == null ? "<dns-firewall-id>" : encodeURIComponent(String(argv["dns-firewall-id"]))}`,
						pathParams: {
							"dns-firewall-id": String(argv["dns-firewall-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										attack_mitigation: {
											enabled: argv["attack-mitigation-enabled"],
											only_when_upstream_unhealthy:
												argv["attack-mitigation-only-when-upstream-unhealthy"],
										},
										deprecate_any_requests: argv["deprecate-any-requests"],
										ecs_fallback: argv["ecs-fallback"],
										maximum_cache_ttl: argv["maximum-cache-ttl"],
										minimum_cache_ttl: argv["minimum-cache-ttl"],
										name: argv["name"],
										negative_cache_ttl: argv["negative-cache-ttl"],
										ratelimit: argv["ratelimit"],
										retries: argv["retries"],
										upstream_ips: argv["upstream-ips"],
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
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							dns_firewall_id: argv["dns-firewall-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					attack_mitigation: {
						enabled: argv["attack-mitigation-enabled"],
						only_when_upstream_unhealthy:
							argv["attack-mitigation-only-when-upstream-unhealthy"],
					},
					deprecate_any_requests: argv["deprecate-any-requests"],
					ecs_fallback: argv["ecs-fallback"],
					maximum_cache_ttl: argv["maximum-cache-ttl"],
					minimum_cache_ttl: argv["minimum-cache-ttl"],
					name: argv["name"],
					negative_cache_ttl: argv["negative-cache-ttl"],
					ratelimit: argv["ratelimit"],
					retries: argv["retries"],
					upstream_ips: argv["upstream-ips"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						dns_firewall_id: argv["dns-firewall-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
