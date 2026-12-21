import operation from "../../../../_operations/radar/bgp/rpki/roas/timeseries.js";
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
			"$0 radar bgp rpki roas timeseries\n\nRetrieves RPKI ROA (Route Origin Authorization) validation ratios over time. Returns the selected metric as a time series. Supports filtering by ASN or location (country code) — multiple values of the same filter type produce one series per value. If no ASN or location is specified, returns the global aggregate."
		),
		{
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
			metric: {
				type: "string",
				description:
					"Which RPKI ROA validation metric to return. validPfxsRatio = ratio of RPKI-valid prefixes (IPv4+IPv6 combined). validPfxsV4Ratio / validPfxsV6Ratio = same, split by IP version. validIpsRatio = ratio of RPKI-valid address space (IPv4 /24s + IPv6 /48s). validIpsV4Ratio / validIpsV6Ratio = same, split by IP version.",
				choices: [
					"validPfxsRatio",
					"validPfxsV4Ratio",
					"validPfxsV6Ratio",
					"validIpsRatio",
					"validIpsV4Ratio",
					"validIpsV6Ratio",
				],
				defaultDescription: '"validPfxsRatio"',
			},
			asn: {
				type: "string",
				array: true,
				description:
					"Filters results by Autonomous System Number. Specify one or more ASNs. Multiple values generate one series per ASN.",
			},
			location: {
				type: "string",
				array: true,
				description:
					"Filters results by location. Specify a comma-separated list of alpha-2 location codes.",
			},
			name: {
				type: "string",
				array: true,
				description: "Array of names used to label the series in the response.",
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries",
	describe: "Get RPKI ROA deployment time series",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar bgp rpki roas timeseries",
				classification: {
					safeFlags: ["metric", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					metric: argv["metric"],
					asn: argv["asn"],
					location: argv["location"],
					name: argv["name"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar bgp rpki roas timeseries",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/bgp/rpki/roas/timeseries`,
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
