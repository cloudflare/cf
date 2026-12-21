import operation from "../../_operations/radar/traffic-anomalies/list.js";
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
			"$0 radar traffic-anomalies list\n\nRetrieves the latest Internet traffic anomalies, which are signals that might indicate an outage. These alerts are automatically detected by Radar and manually verified by our team."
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
			status: {
				type: "string",
				description: "Status",
				choices: ["VERIFIED", "UNVERIFIED"],
			},
			type: {
				type: "string",
				array: true,
				description:
					"Filters results by entity type (LOCATION, AS, or ORIGIN).",
				choices: ["LOCATION", "AS", "ORIGIN"],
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
			origin: { type: "string", description: "Filters results by origin." },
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
		.coerce("type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("asn", finiteNumber("--asn"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "Get latest Internet traffic anomalies",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar traffic-anomalies list",
				classification: {
					safeFlags: ["status", "data-source", "format", "dry-run"],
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
					status: argv["status"],
					type: argv["type"],
					dataSource: argv["data-source"],
					asn: argv["asn"],
					location: argv["location"],
					origin: argv["origin"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar traffic-anomalies list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/traffic_anomalies`,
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
