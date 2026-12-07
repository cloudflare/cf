import operation from "../../_operations/load-balancers/pools/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/load-balancers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 load-balancers pools update <pool-id>\n\nModify a configured pool."
		)
		.positional("pool-id", {
			type: "string",
			description: "Pool ID",
			demandOption: true,
		})
		.option("check-regions", {
			type: "string",
			array: true,
			description:
				"A list of regions from which to run health checks. Null means every Cloudflare data center.",
		})
		.option("description", {
			type: "string",
			description: "A human-readable description of the pool.",
		})
		.option("enabled", {
			type: "boolean",
			description:
				"Whether to enable (the default) or disable this pool. Disabled pools will not receive traffic and are excluded from health checks. Disabling a pool will cause any load balancers using it to failover to the next pool (if any).",
		})
		.option("health-sources", {
			type: "string",
			array: true,
			description:
				'A list of health sources, ordered from highest to lowest priority, used to evaluate individual origin health and overall pool health. The load balancer uses the first source that has data and falls back to the next. Currently accepted values are null or the exact array ["regional", "global"]; any other combination is rejected. Null (the default) behaves like ["local", "global"]. ["regional", "global"] makes each region steer on its own health, falling back to the global decision when a region has no fresh data. Setting regional requires at least one region in check_regions.',
		})
		.option("latitude", {
			type: "number",
			description:
				"The latitude of the data center containing the origins used in this pool in decimal degrees. If this is set, longitude must also be set.",
		})
		.option("load-shedding-default-percent", {
			type: "number",
			description:
				"The percent of traffic to shed from the pool, according to the default policy. Applies to new sessions and traffic without session affinity. Must be 0 or omitted when mode is dynamic.",
		})
		.option("load-shedding-default-policy", {
			type: "string",
			description:
				"The default policy to use when load shedding. A random policy randomly sheds a given percent of requests. A hash policy computes a hash over the CF-Connecting-IP address and sheds all requests originating from a percent of IPs. When mode is dynamic, only random is supported.",
			choices: ["random", "hash"],
		})
		.coerce("load-shedding-default-policy", (value) =>
			resolveFileToken(value, "load-shedding-default-policy", "text")
		)
		.option("load-shedding-mode", {
			type: "string",
			description:
				"How the amount of traffic to shed is determined. Omit to shed a fixed percentage of traffic set by default_percent and session_percent. Set to dynamic to shed traffic automatically when the load reported by the pool's origins exceeds target_load. Dynamic load shedding only applies to new sessions and traffic without session affinity. Dynamic load shedding is currently in limited availability.",
			choices: ["dynamic"],
		})
		.coerce("load-shedding-mode", (value) =>
			resolveFileToken(value, "load-shedding-mode", "text")
		)
		.option("load-shedding-scaling-factor", {
			type: "number",
			description:
				"Controls how aggressively traffic is shed once the pool load exceeds target_load. Higher values shed more traffic for the same amount of excess load. Must be greater than 0. Required when mode is dynamic, and cannot be set otherwise.",
		})
		.option("load-shedding-session-percent", {
			type: "number",
			description:
				"The percent of existing sessions to shed from the pool, according to the session policy. Must be 0 or omitted when mode is dynamic.",
		})
		.option("load-shedding-session-policy", {
			type: "string",
			description:
				"Only the hash policy is supported for existing sessions (to avoid exponential decay). If omitted, hash is used when session_percent is greater than 0. Cannot be set when mode is dynamic.",
			choices: ["hash"],
		})
		.coerce("load-shedding-session-policy", (value) =>
			resolveFileToken(value, "load-shedding-session-policy", "text")
		)
		.option("load-shedding-target-load", {
			type: "number",
			description:
				"The load threshold for the pool. Only used in dynamic mode, and cannot be set otherwise. Defaults to 0 if omitted, which sheds traffic as soon as the pool load is above 0, so set it explicitly. Origins report their load as a non-negative number in the CF-Origin-Load-Factor header of their responses to HTTP and HTTPS health monitor requests. Cloudflare smooths these values over time into a pool load and starts shedding traffic when the pool load exceeds target_load. Use the same units your origins report in the header.",
		})
		.option("longitude", {
			type: "number",
			description:
				"The longitude of the data center containing the origins used in this pool in decimal degrees. If this is set, latitude must also be set.",
		})
		.option("minimum-origins", {
			type: "number",
			description:
				"The minimum number of origins that must be healthy for this pool to serve traffic. If the number of healthy origins falls below this number, the pool will be marked unhealthy and will failover to the next available pool.",
		})
		.option("monitor", {
			type: "string",
			description:
				"The ID of the Monitor to use for checking the health of origins within this pool.",
		})
		.option("monitor-group", {
			type: "string",
			description:
				"The ID of the Monitor Group to use for checking the health of origins within this pool.",
		})
		.option("name", {
			type: "string",
			description:
				"A short name (tag) for the pool. Only alphanumeric characters, hyphens, and underscores are allowed.",
		})
		.option("networks", {
			type: "string",
			array: true,
			description: "List of networks where Load Balancer or Pool is enabled.",
		})
		.option("notification-email", {
			type: "string",
			description:
				"This field is now deprecated. It has been moved to Cloudflare's Centralized Notification service https://developers.cloudflare.com/fundamentals/notifications/. The email address to send health status notifications to. This can be an individual mailbox or a mailing list. Multiple emails can be supplied as a comma delimited list.",
		})
		.option("notification-filter-origin-disable", {
			type: "boolean",
			description:
				"If set true, disable notifications for this type of resource (pool or origin).",
		})
		.option("notification-filter-origin-healthy", {
			type: "boolean",
			description:
				"If present, send notifications only for this health status (e.g. false for only DOWN events). Use null to reset (all events).",
		})
		.option("notification-filter-pool-disable", {
			type: "boolean",
			description:
				"If set true, disable notifications for this type of resource (pool or origin).",
		})
		.option("notification-filter-pool-healthy", {
			type: "boolean",
			description:
				"If present, send notifications only for this health status (e.g. false for only DOWN events). Use null to reset (all events).",
		})
		.option("origin-steering-policy", {
			type: "string",
			description:
				'The type of origin steering policy to use.\n- `"random"`: Select an origin randomly.\n- `"hash"`: Select an origin by computing a hash over the CF-Connecting-IP address.\n- `"least_outstanding_requests"`: Select an origin by taking into consideration origin weights, as well as each origin\'s number of outstanding requests. Origins with more pending requests are weighted proportionately less relative to others.\n- `"least_connections"`: Select an origin by taking into consideration origin weights, as well as each origin\'s number of open connections. Origins with more open connections are weighted proportionately less relative to others. Supported for HTTP/1 and HTTP/2 connections.',
			choices: [
				"random",
				"hash",
				"least_outstanding_requests",
				"least_connections",
			],
		})
		.coerce("origin-steering-policy", (value) =>
			resolveFileToken(value, "origin-steering-policy", "text")
		)
		.option("origins", {
			type: "string",
			description:
				'The list of origins within this pool. Traffic directed at this pool is balanced across all currently healthy origins, provided the pool itself is healthy. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"address"?: string, "enabled"?: boolean, "flatten_cname"?: boolean, "header"?: {...}, "name"?: string, ...more}]. ? marks optional keys.',
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <pool-id>",
	describe: "Update Pool",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "load-balancers pools update",
				classification: {
					safeFlags: [
						"enabled",
						"load-shedding-default-policy",
						"load-shedding-mode",
						"load-shedding-session-policy",
						"notification-filter-origin-disable",
						"notification-filter-origin-healthy",
						"notification-filter-pool-disable",
						"notification-filter-pool-healthy",
						"origin-steering-policy",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"A short name (tag) for the pool. Only alphanumeric characters, hyphens, and underscores are allowed."
						);
					}
					if (argv["origins"] === undefined) {
						throw new Error(
							"--origins is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf load-balancers pools update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/load_balancers/pools/${argv["pool-id"] == null ? "<pool-id>" : encodeURIComponent(String(argv["pool-id"]))}`,
						pathParams: { "pool-id": String(argv["pool-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										check_regions: argv["check-regions"],
										description: resolveFileToken(
											argv["description"] as string | undefined,
											"description",
											"text"
										),
										enabled: argv["enabled"],
										health_sources: argv["health-sources"],
										latitude: argv["latitude"],
										load_shedding: {
											default_percent: argv["load-shedding-default-percent"],
											default_policy: argv["load-shedding-default-policy"],
											mode: argv["load-shedding-mode"],
											scaling_factor: argv["load-shedding-scaling-factor"],
											session_percent: argv["load-shedding-session-percent"],
											session_policy: argv["load-shedding-session-policy"],
											target_load: argv["load-shedding-target-load"],
										},
										longitude: argv["longitude"],
										minimum_origins: argv["minimum-origins"],
										monitor: resolveFileToken(
											argv["monitor"] as string | undefined,
											"monitor",
											"text"
										),
										monitor_group: resolveFileToken(
											argv["monitor-group"] as string | undefined,
											"monitor-group",
											"text"
										),
										name: resolveFileToken(
											argv["name"] as string | undefined,
											"name",
											"text"
										),
										networks: argv["networks"],
										notification_email: resolveFileToken(
											argv["notification-email"] as string | undefined,
											"notification-email",
											"text"
										),
										notification_filter: {
											origin: {
												disable: argv["notification-filter-origin-disable"],
												healthy: argv["notification-filter-origin-healthy"],
											},
											pool: {
												disable: argv["notification-filter-pool-disable"],
												healthy: argv["notification-filter-pool-healthy"],
											},
										},
										origin_steering: {
											policy: argv["origin-steering-policy"],
										},
										origins: parseObjectArray(argv["origins"], "origins"),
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
							pool_id: argv["pool-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					check_regions: argv["check-regions"],
					description: resolveFileToken(
						argv["description"] as string | undefined,
						"description",
						"text"
					),
					enabled: argv["enabled"],
					health_sources: argv["health-sources"],
					latitude: argv["latitude"],
					load_shedding: {
						default_percent: argv["load-shedding-default-percent"],
						default_policy: argv["load-shedding-default-policy"],
						mode: argv["load-shedding-mode"],
						scaling_factor: argv["load-shedding-scaling-factor"],
						session_percent: argv["load-shedding-session-percent"],
						session_policy: argv["load-shedding-session-policy"],
						target_load: argv["load-shedding-target-load"],
					},
					longitude: argv["longitude"],
					minimum_origins: argv["minimum-origins"],
					monitor: resolveFileToken(
						argv["monitor"] as string | undefined,
						"monitor",
						"text"
					),
					monitor_group: resolveFileToken(
						argv["monitor-group"] as string | undefined,
						"monitor-group",
						"text"
					),
					name: resolveFileToken(
						argv["name"] as string | undefined,
						"name",
						"text"
					),
					networks: argv["networks"],
					notification_email: resolveFileToken(
						argv["notification-email"] as string | undefined,
						"notification-email",
						"text"
					),
					notification_filter: {
						origin: {
							disable: argv["notification-filter-origin-disable"],
							healthy: argv["notification-filter-origin-healthy"],
						},
						pool: {
							disable: argv["notification-filter-pool-disable"],
							healthy: argv["notification-filter-pool-healthy"],
						},
					},
					origin_steering: {
						policy: argv["origin-steering-policy"],
					},
					origins: parseObjectArray(argv["origins"], "origins"),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						pool_id: argv["pool-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
