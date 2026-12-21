import operation from "../../_operations/radar/cves/timeseries-groups.js";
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
				"$0 radar cves timeseries-groups <dimension>\n\nRetrieves the distribution of CVEs published over time by the specified dimension, for the dimension’s top items in the date range. Single-valued dimensions group the rest under `other`; percentages divide by the CVEs published in each interval. A CVE counts once in each of its `cwe`, `vendor` and `cvss_version` values, so with `normalization=PERCENTAGE` their percentages can add up to more than 100%, and `meta.normalization` is `OVERLAPPED_PERCENTAGE`. They only accept the `severity` and `kev` filters."
			)
			.positional("dimension", {
				type: "string",
				description:
					"Specifies the CVE attribute by which to group the results. \`cwe\`, \`vendor\` and \`cvss_version\` count published CVEs, and a CVE counts once in each of its CWEs, vendors and CVSS versions, so their shares can add up to more than 100%.",
				demandOption: true,
			}),
		{
			"agg-interval": {
				type: "string",
				description:
					"Aggregation interval of the results, in UTC. Weeks start on Monday. When omitted, it is selected from the date range.",
				choices: ["1d", "1w", "1M", "1y"],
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
			severity: {
				type: "string",
				array: true,
				description:
					"Filters results by the severity of the CVE's lead CVSS score. `UNSCORED` is CVEs with no score yet.",
				choices: ["CRITICAL", "HIGH", "MEDIUM", "LOW", "NONE", "UNSCORED"],
			},
			state: {
				type: "string",
				array: true,
				description:
					"Filters results by CVE state. Defaults to `PUBLISHED`, except when grouping by state.",
				choices: ["PUBLISHED", "REJECTED"],
			},
			kev: {
				type: "boolean",
				description:
					"Filters results by whether the CVE is in CISA's Known Exploited Vulnerabilities (KEV) catalog.",
			},
			assigner: {
				type: "string",
				array: true,
				description:
					"Filters results by the name of the CVE Numbering Authority (CNA) that assigned the CVE ID, as in the `assigner` dimension. `UNKNOWN` is CVEs whose CNA NVD doesn't name.",
			},
			"cvss-source": {
				type: "string",
				array: true,
				description:
					"Filters results by the name of the organization that gave the CVE's lead CVSS score, as in the `cvss_source` dimension. `UNSCORED` is CVEs with no score yet.",
			},
			"limit-per-group": {
				type: "number",
				description:
					"Limits the number of items to the top ones within the date range, 10 by default. Single-valued dimensions group the rest under `other`; `cwe`, `vendor` and `cvss_version` leave them out. Minimum value is 2.",
			},
			normalization: {
				type: "string",
				description:
					"Normalization method applied to the results. Refer to [Normalization methods](https://developers.cloudflare.com/radar/concepts/normalization/).",
				choices: ["RAW_VALUES", "PERCENTAGE"],
				defaultDescription: '"RAW_VALUES"',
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
		.coerce("severity", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("state", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("limit-per-group", finiteNumber("--limit-per-group"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries-groups <dimension>",
	describe: "Get CVEs time series grouped by dimension",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves timeseries-groups",
				classification: {
					safeFlags: [
						"agg-interval",
						"kev",
						"normalization",
						"format",
						"dry-run",
					],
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
					severity: argv["severity"],
					state: argv["state"],
					kev: argv["kev"],
					assigner: argv["assigner"],
					cvssSource: argv["cvss-source"],
					limitPerGroup: argv["limit-per-group"],
					normalization: argv["normalization"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar cves timeseries-groups",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/cves/timeseries_groups/${argv["dimension"] == null ? "<dimension>" : encodeURIComponent(String(argv["dimension"]))}`,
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
