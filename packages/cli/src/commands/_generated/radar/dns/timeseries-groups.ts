import operation from "../../_operations/radar/dns/timeseries-groups.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * timeseries-groups command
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
		yargs
			.usage(
				"$0 radar dns timeseries-groups <dimension>\n\nRetrieves the distribution of DNS queries grouped by dimension over time."
			)
			.positional("dimension", {
				type: "string",
				description:
					"Specifies the attribute by which to group the results. Grouping by \`TLD_DNS_MAGNITUDE\` does not support sub-daily aggregation intervals; \`15m\` and \`1h\` are raised to \`1d\`.",
				demandOption: true,
			}),
		{
			"agg-interval": {
				type: "string",
				description:
					"Aggregation interval of the results (e.g., in 15 minutes or 1 hour intervals). Refer to [Aggregation intervals](https://developers.cloudflare.com/radar/concepts/aggregation-intervals/). When omitted, the interval is auto-selected from the requested date range; finer intervals are only available for shorter ranges. If the requested interval is too granular for the date range, the request is rejected.",
				choices: ["15m", "1h", "1d", "1w"],
			},
			name: {
				type: "string",
				array: true,
				description: "Array of names used to label the series in the response.",
			},
			"date-range": {
				type: "string",
				array: true,
				description:
					"Filters results by relative date range ending at the current time, with each value producing a separate series. Use `<n>d` for days (up to `364d`) or `<n>w` for weeks (up to `52w`). Append `control` to request the equivalent previous period for comparison: the comparison window is shifted back by the current window's length rounded up to a whole number of weeks, so it keeps the same weekday alignment and does not overlap the current window (e.g. `7dcontrol` covers days -14 to -7, `10dcontrol` covers days -24 to -14). For example, pass `7d` and `7dcontrol` to compare this week with the previous week. All series must resolve to the same duration as the main series; relative ranges (including `control`) satisfy this automatically. Use this parameter or set specific start and end dates (`dateStart` and `dateEnd` parameters).",
			},
			"date-start": {
				type: "string",
				array: true,
				description:
					"Start of the date range. Alternative to `dateRange`; provide together with `dateEnd`. When requesting comparison series, every series must resolve to the same duration as the main series. Each `dateStart`/`dateEnd` is floored to the nearest 15 minutes before evaluation, so windows whose durations match only before alignment may be rejected.",
			},
			"date-end": {
				type: "string",
				array: true,
				description:
					"End of the date range (inclusive). Alternative to `dateRange`; provide together with `dateStart`. When requesting comparison series, every series must resolve to the same duration as the main series. Each `dateStart`/`dateEnd` is floored to the nearest 15 minutes before evaluation, so windows whose durations match only before alignment may be rejected.",
			},
			asn: {
				type: "string",
				array: true,
				description:
					"Filters results by Autonomous System. Specify one or more Autonomous System Numbers (ASNs) as a comma-separated list. Prefix with `-` to exclude ASNs from results. For example, `-174, 3356` excludes results from AS174, but includes results from AS3356.",
			},
			location: {
				type: "string",
				array: true,
				description:
					"Filters results by location. Specify a comma-separated list of alpha-2 codes. Prefix with `-` to exclude locations from results. For example, `-US,PT` excludes results from the US, but includes results from PT.",
			},
			continent: {
				type: "string",
				array: true,
				description:
					"Filters results by continent. Specify a comma-separated list of alpha-2 codes. Prefix with `-` to exclude continents from results. For example, `-EU,NA` excludes results from EU, but includes results from NA.",
			},
			"cache-hit": {
				type: "string",
				array: true,
				description: "Filters results based on cache status.",
			},
			nodata: {
				type: "string",
				array: true,
				description:
					"Specifies whether the response includes empty DNS responses (NODATA).",
				defaultDescription: '["true"]',
			},
			protocol: {
				type: "string",
				array: true,
				description: "Filters results by DNS transport protocol.",
				choices: ["UDP", "TCP", "HTTPS", "TLS"],
			},
			"query-type": {
				type: "string",
				array: true,
				description: "Filters results by DNS query type.",
				choices: [
					"A",
					"AAAA",
					"A6",
					"AFSDB",
					"ANY",
					"APL",
					"ATMA",
					"AXFR",
					"CAA",
					"CDNSKEY",
					"CDS",
					"CERT",
					"CNAME",
					"CSYNC",
					"DHCID",
					"DLV",
					"DNAME",
					"DNSKEY",
					"DOA",
					"DS",
					"EID",
					"EUI48",
					"EUI64",
					"GPOS",
					"GID",
					"HINFO",
					"HIP",
					"HTTPS",
					"IPSECKEY",
					"ISDN",
					"IXFR",
					"KEY",
					"KX",
					"L32",
					"L64",
					"LOC",
					"LP",
					"MAILA",
					"MAILB",
					"MB",
					"MD",
					"MF",
					"MG",
					"MINFO",
					"MR",
					"MX",
					"NAPTR",
					"NB",
					"NBSTAT",
					"NID",
					"NIMLOC",
					"NINFO",
					"NS",
					"NSAP",
					"NSEC",
					"NSEC3",
					"NSEC3PARAM",
					"NULL",
					"NXT",
					"OPENPGPKEY",
					"OPT",
					"PTR",
					"PX",
					"RKEY",
					"RP",
					"RRSIG",
					"RT",
					"SIG",
					"SINK",
					"SMIMEA",
					"SOA",
					"SPF",
					"SRV",
					"SSHFP",
					"SVCB",
					"TA",
					"TALINK",
					"TKEY",
					"TLSA",
					"TSIG",
					"TXT",
					"UINFO",
					"UID",
					"UNSPEC",
					"URI",
					"WKS",
					"X25",
					"ZONEMD",
				],
			},
			"response-code": {
				type: "string",
				array: true,
				description: "Filters results by DNS response code.",
				choices: [
					"NOERROR",
					"FORMERR",
					"SERVFAIL",
					"NXDOMAIN",
					"NOTIMP",
					"REFUSED",
					"YXDOMAIN",
					"YXRRSET",
					"NXRRSET",
					"NOTAUTH",
					"NOTZONE",
					"BADSIG",
					"BADKEY",
					"BADTIME",
					"BADMODE",
					"BADNAME",
					"BADALG",
					"BADTRUNC",
					"BADCOOKIE",
				],
			},
			"response-ttl": {
				type: "string",
				array: true,
				description: "Filters results by DNS response TTL.",
				choices: [
					"LTE_1M",
					"GT_1M_LTE_5M",
					"GT_5M_LTE_15M",
					"GT_15M_LTE_1H",
					"GT_1H_LTE_1D",
					"GT_1D_LTE_1W",
					"GT_1W",
				],
			},
			dnssec: {
				type: "string",
				array: true,
				description:
					"Filters results based on DNSSEC (DNS Security Extensions) support.",
				choices: ["INVALID", "INSECURE", "SECURE", "OTHER"],
			},
			"dnssec-aware": {
				type: "string",
				array: true,
				description:
					"Filters results based on DNSSEC (DNS Security Extensions) client awareness.",
				choices: ["SUPPORTED", "NOT_SUPPORTED"],
			},
			"dnssec-e2e": {
				type: "string",
				array: true,
				description:
					"Filters results based on DNSSEC-validated answers by end-to-end security status.",
			},
			"as-category": {
				type: "string",
				array: true,
				description:
					"Filters results by the inferred network type of the Autonomous System: `ACCESS_ISP` (networks connecting end users, plus transit), `HOSTING_CLOUD_CONTENT` (hosting providers, clouds and CDNs), `ORGANIZATION` (enterprises, universities, governments, banks and IXP route servers), or `UNCLASSIFIED` (the AS isn't classified, or the traffic couldn't be mapped to an AS). In HTTP, only supported for date ranges starting on or after 2023-05-01.",
				choices: [
					"ACCESS_ISP",
					"HOSTING_CLOUD_CONTENT",
					"ORGANIZATION",
					"UNCLASSIFIED",
				],
			},
			"ip-version": {
				type: "string",
				array: true,
				description: "Filters results by IP version (Ipv4 vs. IPv6).",
				choices: ["IPv4", "IPv6"],
			},
			"limit-per-group": {
				type: "number",
				description:
					'Limits the number of objects per group to the top items within the specified time range. When item count exceeds the limit, extra items appear grouped under an "other" category. Only supported on high-cardinality dimensions; otherwise the request is rejected. Minimum value is 2.',
			},
			"matching-answer": {
				type: "string",
				array: true,
				description:
					"Filters results based on whether the queries have a matching answer.",
			},
			tld: {
				type: "string",
				array: true,
				description:
					"Filters results by top-level domain. Incompatible with the `ipVersion`, `protocol`, `dnssecE2e`, `dnssecAware`, `responseTtl`, and `cacheHit` filters/dimensions; this restriction does not apply to country-code TLDs (2-letter, e.g. `uk`).",
			},
			normalization: {
				type: "string",
				description:
					"Normalization method applied to the results. Refer to [Normalization methods](https://developers.cloudflare.com/radar/concepts/normalization/). `RANK` is only meaningful with the `TLD_DNS_MAGNITUDE` dimension, where it ranks TLDs by DNS query magnitude at each timestamp; for other dimensions it has no effect.",
				choices: ["PERCENTAGE", "MIN0_MAX", "RANK"],
				defaultDescription: '"PERCENTAGE"',
			},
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
		.coerce("protocol", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("query-type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("response-code", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("response-ttl", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("dnssec", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("dnssec-aware", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("as-category", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("ip-version", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("limit-per-group", finiteNumber("--limit-per-group"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries-groups <dimension>",
	describe: "Get DNS time series grouped by dimension",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar dns timeseries-groups",
				classification: {
					safeFlags: ["agg-interval", "normalization", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					aggInterval: argv["agg-interval"],
					name: argv["name"],
					dateRange: argv["date-range"],
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					asn: argv["asn"],
					location: argv["location"],
					continent: argv["continent"],
					cacheHit: argv["cache-hit"],
					nodata: argv["nodata"],
					protocol: argv["protocol"],
					queryType: argv["query-type"],
					responseCode: argv["response-code"],
					responseTtl: argv["response-ttl"],
					dnssec: argv["dnssec"],
					dnssecAware: argv["dnssec-aware"],
					dnssecE2e: argv["dnssec-e2e"],
					asCategory: argv["as-category"],
					ipVersion: argv["ip-version"],
					limitPerGroup: argv["limit-per-group"],
					matchingAnswer: argv["matching-answer"],
					tld: argv["tld"],
					normalization: argv["normalization"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar dns timeseries-groups",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/dns/timeseries_groups/${argv["dimension"] == null ? "<dimension>" : encodeURIComponent(String(argv["dimension"]))}`,
						pathParams: { dimension: String(argv["dimension"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						dimension: argv["dimension"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
