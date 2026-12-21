import operation from "../../_operations/radar/http/timeseries-groups.js";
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
				"$0 radar http timeseries-groups <dimension>\n\nRetrieves the distribution of HTTP requests grouped by dimension."
			)
			.positional("dimension", {
				type: "string",
				description:
					"Specifies the HTTP attribute by which to group the results.",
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
			"geo-id": {
				type: "string",
				array: true,
				description:
					"Filters results by Geolocation. Specify a comma-separated list of GeoNames IDs. Prefix with `-` to exclude geoIds from results. For example, `-2267056,360689` excludes results from the 2267056 (Lisbon), but includes results from 5128638 (New York).",
			},
			"api-traffic": {
				type: "string",
				array: true,
				description:
					"Filters results by API traffic classification. API traffic is identified by JSON or XML response content types on dynamic (non-cacheable) HTTP requests. Incompatible with the `browserFamily`, `deviceType`, `httpProtocol`, `httpVersion`, `ipVersion`, `os`, and `tlsVersion` filters/dimensions. When set, results can only be further filtered by location, continent, or Autonomous System.",
				choices: ["API", "NON_API"],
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
			"bot-class": {
				type: "string",
				array: true,
				description:
					"Filters results by bot class. Refer to [Bot classes](https://developers.cloudflare.com/radar/concepts/bot-classes/).",
				choices: ["LIKELY_AUTOMATED", "LIKELY_HUMAN"],
			},
			"content-type": {
				type: "string",
				array: true,
				description:
					"Filters results by content type category. When set, results can only be further filtered by location, continent, or Autonomous System.",
				choices: [
					"HTML",
					"IMAGES",
					"JSON",
					"JAVASCRIPT",
					"CSS",
					"PLAIN_TEXT",
					"FONTS",
					"XML",
					"YAML",
					"VIDEO",
					"AUDIO",
					"MARKDOWN",
					"DOCUMENTS",
					"BINARY",
					"SERIALIZATION",
					"OTHER",
				],
			},
			"limit-per-group": {
				type: "number",
				description:
					'Limits the number of objects per group to the top items within the specified time range. When item count exceeds the limit, extra items appear grouped under an "other" category. Only supported on high-cardinality dimensions; otherwise the request is rejected. Minimum value is 2.',
			},
			"device-type": {
				type: "string",
				array: true,
				description: "Filters results by device type.",
				choices: ["DESKTOP", "MOBILE", "OTHER"],
			},
			"http-protocol": {
				type: "string",
				array: true,
				description: "Filters results by HTTP protocol (HTTP vs. HTTPS).",
				choices: ["HTTP", "HTTPS"],
			},
			"http-version": {
				type: "string",
				array: true,
				description: "Filters results by HTTP version.",
				choices: ["HTTPv1", "HTTPv2", "HTTPv3"],
			},
			normalization: {
				type: "string",
				description:
					"Normalization method applied to the results. Refer to [Normalization methods](https://developers.cloudflare.com/radar/concepts/normalization/).",
				choices: ["PERCENTAGE", "MIN0_MAX"],
				defaultDescription: '"PERCENTAGE"',
			},
			"ip-version": {
				type: "string",
				array: true,
				description: "Filters results by IP version (Ipv4 vs. IPv6).",
				choices: ["IPv4", "IPv6"],
			},
			os: {
				type: "string",
				array: true,
				description: "Filters results by operating system.",
				choices: [
					"WINDOWS",
					"MACOSX",
					"IOS",
					"ANDROID",
					"CHROMEOS",
					"LINUX",
					"SMART_TV",
				],
			},
			"tls-version": {
				type: "string",
				array: true,
				description: "Filters results by TLS version.",
				choices: ["TLSv1_0", "TLSv1_1", "TLSv1_2", "TLSv1_3", "TLSvQUIC"],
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
		.coerce("api-traffic", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("as-category", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("bot-class", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("content-type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("limit-per-group", finiteNumber("--limit-per-group"))
		.coerce("device-type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("http-protocol", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("http-version", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("ip-version", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("os", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("tls-version", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries-groups <dimension>",
	describe: "Get HTTP requests time series grouped by dimension",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar http timeseries-groups",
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
					geoId: argv["geo-id"],
					apiTraffic: argv["api-traffic"],
					asCategory: argv["as-category"],
					botClass: argv["bot-class"],
					contentType: argv["content-type"],
					limitPerGroup: argv["limit-per-group"],
					deviceType: argv["device-type"],
					httpProtocol: argv["http-protocol"],
					httpVersion: argv["http-version"],
					normalization: argv["normalization"],
					ipVersion: argv["ip-version"],
					os: argv["os"],
					tlsVersion: argv["tls-version"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar http timeseries-groups",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/http/timeseries_groups/${argv["dimension"] == null ? "<dimension>" : encodeURIComponent(String(argv["dimension"]))}`,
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
