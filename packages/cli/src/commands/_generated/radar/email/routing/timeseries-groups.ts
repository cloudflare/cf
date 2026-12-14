import operation from "../../../_operations/radar/email/routing/timeseries-groups.js";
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
				"$0 radar email routing timeseries-groups <dimension>\n\nRetrieves the distribution of email routing metrics grouped by dimension over time."
			)
			.positional("dimension", {
				type: "string",
				description: "Specifies the attribute by which to group the results.",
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
			arc: {
				type: "string",
				array: true,
				description:
					"Filters results by ARC (Authenticated Received Chain) validation.",
				choices: ["PASS", "NONE", "FAIL"],
			},
			dkim: {
				type: "string",
				array: true,
				description:
					"Filters results by DKIM (DomainKeys Identified Mail) validation status.",
				choices: ["PASS", "NONE", "FAIL"],
			},
			dmarc: {
				type: "string",
				array: true,
				description:
					"Filters results by DMARC (Domain-based Message Authentication, Reporting and Conformance) validation status.",
				choices: ["PASS", "NONE", "FAIL"],
			},
			spf: {
				type: "string",
				array: true,
				description:
					"Filters results by SPF (Sender Policy Framework) validation status.",
				choices: ["PASS", "NONE", "FAIL"],
			},
			"ip-version": {
				type: "string",
				array: true,
				description: "Filters results by IP version (Ipv4 vs. IPv6).",
				choices: ["IPv4", "IPv6"],
			},
			encrypted: {
				type: "string",
				array: true,
				description:
					"Filters results by encryption status (encrypted vs. not-encrypted).",
				choices: ["ENCRYPTED", "NOT_ENCRYPTED"],
			},
			"limit-per-group": {
				type: "number",
				description:
					'Limits the number of objects per group to the top items within the specified time range. When item count exceeds the limit, extra items appear grouped under an "other" category. Only supported on high-cardinality dimensions; otherwise the request is rejected. Minimum value is 2.',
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
		.coerce("arc", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("dkim", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("dmarc", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("spf", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("ip-version", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("encrypted", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("limit-per-group", finiteNumber("--limit-per-group"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries-groups <dimension>",
	describe: "Get email routing time series grouped by dimension",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar email routing timeseries-groups",
				classification: {
					safeFlags: ["agg-interval", "format", "dry-run"],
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
					arc: argv["arc"],
					dkim: argv["dkim"],
					dmarc: argv["dmarc"],
					spf: argv["spf"],
					ipVersion: argv["ip-version"],
					encrypted: argv["encrypted"],
					limitPerGroup: argv["limit-per-group"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar email routing timeseries-groups",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/email/routing/timeseries_groups/${argv["dimension"] == null ? "<dimension>" : encodeURIComponent(String(argv["dimension"]))}`,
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
