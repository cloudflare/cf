import operation from "../../_operations/radar/annotations/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/radar.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 radar annotations list\n\nRetrieves the latest annotations."
		),
		{
			limit: {
				type: "number",
				description: "Limits the number of objects returned in the response.",
				defaultDescription: "5",
			},
			offset: {
				type: "number",
				description:
					"Skips the specified number of objects before fetching the results.",
			},
			"date-range": {
				type: "string",
				description:
					"Filters results by a relative date range ending at the current time. Use `<n>d` for days (up to `364d`) or `<n>w` for weeks (up to `52w`), e.g. `7d`. Append `control` to request the equivalent previous period for comparison: the comparison window is shifted back by the current window's length rounded up to a whole number of weeks, so it keeps the same weekday alignment and does not overlap the current window (e.g. `3dcontrol` covers days -10 to -7, `7dcontrol` covers days -14 to -7, `28dcontrol` covers days -56 to -28, and `10dcontrol` covers days -24 to -14). Mutually exclusive with `dateStart`/`dateEnd`.",
			},
			"date-start": {
				type: "string",
				description:
					"Start of the date range (inclusive). Alternative to `dateRange`; provide together with `dateEnd`.",
			},
			"date-end": {
				type: "string",
				description:
					"End of the date range (inclusive). Alternative to `dateRange`; provide together with `dateStart`.",
			},
			"data-source": {
				type: "string",
				description: "Filters results by data source.",
				choices: [
					"ALL",
					"AI_BOTS",
					"AI_GATEWAY",
					"BGP",
					"BOTS",
					"CONNECTION_ANOMALY",
					"CT",
					"DNS",
					"DNS_MAGNITUDE",
					"DNS_AS112",
					"DOS",
					"EMAIL_ROUTING",
					"EMAIL_SECURITY",
					"FW",
					"FW_PG",
					"HTTP",
					"HTTP_CONTROL",
					"HTTP_CRAWLER_REFERER",
					"HTTP_ORIGINS",
					"IQI",
					"LEAKED_CREDENTIALS",
					"NET",
					"ROBOTS_TXT",
					"SPEED",
					"WORKERS_AI",
				],
			},
			"event-type": {
				type: "string",
				description:
					"Filters results by event type. EVENT is a legacy alias for GENERAL.",
				choices: [
					"EVENT",
					"GENERAL",
					"OUTAGE",
					"PARTIAL_PROJECTION",
					"PIPELINE",
					"TRAFFIC_ANOMALY",
				],
			},
			"outage-type": {
				type: "string",
				description: "Filters results by outage type.",
				choices: ["NATIONWIDE", "REGIONAL", "NETWORK", "PLATFORM"],
			},
			"outage-cause": {
				type: "string",
				description: "Filters results by outage cause.",
				choices: [
					"BLOCKING",
					"CABLE_CUT",
					"CYBERATTACK",
					"DNS",
					"FIRE",
					"GOVERNMENT_DIRECTED",
					"MAINTENANCE",
					"MECHANICAL",
					"MILITARY_ACTION",
					"MISCONFIGURATION",
					"NATURAL_DISASTER",
					"NETWORK_PROBLEM",
					"POWER_OUTAGE",
					"SOFTWARE",
					"TECHNICAL_PROBLEM",
					"UNKNOWN",
					"WEATHER",
				],
			},
			tags: {
				type: "string",
				array: true,
				description:
					"Filters results by annotation tag. Matches annotations carrying at least one of the given tags.",
				choices: [
					"ADM1",
					"ADM2",
					"API_TRAFFIC",
					"ARC",
					"AS",
					"ASN",
					"ATTACKS",
					"AUTHOR",
					"BANDWIDTH",
					"BITRATE",
					"BOT",
					"BOT_CATEGORY",
					"BOT_CLASS",
					"BOT_KIND",
					"BOT_OPERATOR",
					"BROWSER",
					"BROWSER_FAMILY",
					"BYTES",
					"CA",
					"CACHE_HIT",
					"CA_OWNER",
					"CHECK_RESULT",
					"CLIENT_TYPE",
					"COMPROMISED",
					"CONTENT_TYPE",
					"CRAWL_PURPOSE",
					"CRAWL_REFER_RATIO",
					"DEVICE_TYPE",
					"DKIM",
					"DMARC",
					"DNS",
					"DNSSEC",
					"DNSSEC_AWARE",
					"DNSSEC_E2E",
					"DOMAIN_CATEGORY",
					"DURATION",
					"EDNS",
					"ENCRYPTED",
					"ENTRY_TYPE",
					"EXPIRATION_STATUS",
					"HAS_IPS",
					"HAS_MATCHING_ANSWER",
					"HAS_WILDCARDS",
					"HTTP_METHOD",
					"HTTP_PROTOCOL",
					"HTTP_VERSION",
					"INDUSTRY",
					"IP_VERSION",
					"JITTER",
					"KEY_AGREEMENT",
					"LATENCY",
					"LOCATION",
					"LOCATION_LATENCY",
					"LOG",
					"LOG_API",
					"LOG_OPERATOR",
					"MALICIOUS",
					"MANAGED_RULES",
					"MITIGATION_PRODUCT",
					"MODEL",
					"NAMESERVER_LATENCY",
					"ORIGIN",
					"ORIGIN_AS",
					"ORIGIN_LOCATION",
					"ORIGIN_TARGET_LOCATION_PAIR",
					"OS",
					"PERCENTILE",
					"POST_QUANTUM",
					"PREFIX",
					"PRODUCT",
					"PROTOCOL",
					"PROVIDER",
					"PUBLIC_KEY_ALGORITHM",
					"QUERY_TYPE",
					"REFERER",
					"REGION",
					"RESPONSE_CODE",
					"RESPONSE_STATUS",
					"RESPONSE_STATUS_CATEGORY",
					"RESPONSE_TTL",
					"SIGNATURE_ALGORITHM",
					"SPAM",
					"SPF",
					"SPOOF",
					"SUCCESS_RATE",
					"TARGET_LOCATION",
					"TASK",
					"THREAT_CATEGORY",
					"TLD",
					"TLD_DNS_MAGNITUDE",
					"TLS_VERSION",
					"UPDATE_TYPE",
					"USER_AGENT",
					"VALIDATION_LEVEL",
					"VECTOR",
					"VERTICAL",
				],
			},
			query: {
				type: "string",
				description:
					"Filters results by a free-text match on the annotation description, id, or linked entities (location, ASN, origin).",
			},
			asn: {
				type: "number",
				description:
					"Filters results by Autonomous System. Specify a single Autonomous System Number (ASN) as integer.",
			},
			location: {
				type: "string",
				description:
					"Filters results by location. Specify an alpha-2 location code.",
			},
			"geo-id": {
				type: "string",
				description:
					"Filters results by geolocation. Refer to [GeoNames](https://download.geonames.org/export/dump/readme.txt).",
			},
			origin: { type: "string", description: "Filters results by origin." },
			tld: {
				type: "string",
				description: "Filters results by top-level domain.",
			},
			ca: {
				type: "string",
				description: "Filters results by certificate authority.",
			},
			log: {
				type: "string",
				description: "Filters results by certificate log.",
			},
			bot: { type: "string", description: "Filters results by bot." },
			format: {
				type: "string",
				description: "Format in which results will be returned.",
				choices: ["JSON", "CSV"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("limit", finiteNumber("--limit"))
		.coerce("offset", finiteNumber("--offset"))
		.coerce("tags", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("asn", finiteNumber("--asn"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "Get latest annotations",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar annotations list",
				classification: {
					safeFlags: [
						"data-source",
						"event-type",
						"outage-type",
						"outage-cause",
						"format",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					offset: argv["offset"],
					dateRange: argv["date-range"],
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					dataSource: argv["data-source"],
					eventType: argv["event-type"],
					outageType: argv["outage-type"],
					outageCause: argv["outage-cause"],
					tags: argv["tags"],
					query: argv["query"],
					asn: argv["asn"],
					location: argv["location"],
					geoId: argv["geo-id"],
					origin: argv["origin"],
					tld: argv["tld"],
					ca: argv["ca"],
					log: argv["log"],
					bot: argv["bot"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar annotations list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/annotations`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
