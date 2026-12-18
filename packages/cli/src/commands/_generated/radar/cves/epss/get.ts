import operation from "../../../_operations/radar/cves/epss/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/radar.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 radar cves epss get <cve-id>\n\nRetrieves FIRST's EPSS score and percentile for a CVE over time, since FIRST's history starts (2021-04-14), updated daily. Rather than a point per day, `scores` has the points where the score or percentile changed: each holds until the next one. `events` marks days FIRST changed every score at once, with a new model or a broad shift."
		)
		.positional("cve-id", {
			type: "string",
			description: "CVE ID, in any case.",
			demandOption: true,
		})
		.option("date-range", {
			type: "string",
			description:
				"Filters the history by a relative range of whole UTC days ending today: `<n>d` for the last n days, today included (up to `364d`; today has no score until FIRST publishes it, see `until`), or `<n>w` for weeks (up to `52w`). Append `control` for the previous period, as in other `dateRange` parameters. Mutually exclusive with `dateStart`/`dateEnd`; without any of them, the whole history is returned.",
		})
		.option("date-start", {
			type: "string",
			description:
				"The first day of the history, inclusive, as `YYYY-MM-DD` in UTC. Defaults to the start of the history.",
		})
		.option("date-end", {
			type: "string",
			description:
				"The last day of the history, inclusive, as `YYYY-MM-DD` in UTC. Defaults to the latest day.",
		})
		.option("format", {
			type: "string",
			description: "Format in which results will be returned.",
			choices: ["JSON", "CSV"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <cve-id>",
	describe: "Get CVE EPSS history",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves epss get",
				classification: {
					safeFlags: ["format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					dateRange: argv["date-range"],
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					format: argv["format"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ cve_id: argv["cve-id"], ...queryParams },
						{
							command: "cf radar cves epss get",
							path: "/radar/cves/{cve_id}/epss",
							pathParams: { cve_id: "cve-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { cve_id: argv["cve-id"], ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
