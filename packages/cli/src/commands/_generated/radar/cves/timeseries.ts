import operation from "../../_operations/radar/cves/timeseries.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * timeseries command
 * @generated from apis/overlays/radar.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 radar cves timeseries\n\nRetrieves the number of CVEs published over time, by publication date (UTC). Counts published CVEs unless filtered by state. `1h` intervals cover up to the last 7 days."
		),
		{
			"agg-interval": {
				type: "string",
				description:
					"Aggregation interval of the results, in UTC. Weeks start on Monday. `1h` is only available for time series of up to 7 days. When omitted, it is selected from the date range.",
				choices: ["1h", "1d", "1w", "1M", "1y"],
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
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries",
	describe: "Get CVEs time series",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves timeseries",
				classification: {
					safeFlags: ["agg-interval", "kev", "format", "dry-run"],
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
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar cves timeseries",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/cves/timeseries`,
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
