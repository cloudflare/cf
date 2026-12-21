import operation from "../../_operations/radar/cves/list.js";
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
			"$0 radar cves list\n\nRetrieves CVEs, newest first by default, from the CVE List and NVD, with CISA KEV entries. Filters work as in the CVE stats, plus a lead CVSS score range and a published date range. `totalCount` is how many CVEs match."
		),
		{
			query: {
				type: "string",
				description:
					"Searches CVEs. An ID, its start or its number (`CVE-2021-44228`, `2021-442`, `44228`) match by ID, and a year (`2021`) matches its IDs; other text matches the title, description, products and weaknesses, up to the 50 best matches, before the filters and sort apply.",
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
			"score-min": {
				type: "number",
				description:
					"Filters CVEs whose lead CVSS score is at least this, from 0 to 10. Leaves out unscored CVEs.",
			},
			"score-max": {
				type: "number",
				description:
					"Filters CVEs whose lead CVSS score is at most this, from 0 to 10. Leaves out unscored CVEs.",
			},
			"date-range": {
				type: "string",
				description:
					"Filters CVEs published in a relative date range ending at the current time: `<n>d` for days (up to `364d`) or `<n>w` for weeks (up to `52w`). Mutually exclusive with `dateStart`/`dateEnd`.",
			},
			"date-start": {
				type: "string",
				description: "Filters CVEs published at or after this time.",
			},
			"date-end": {
				type: "string",
				description: "Filters CVEs published before this time.",
			},
			"sort-by": {
				type: "string",
				description:
					"Sorts CVEs by when they were published or by their lead CVSS score. Sorting by score leaves out unscored CVEs.",
				choices: ["PUBLISHED", "SCORE"],
				defaultDescription: '"PUBLISHED"',
			},
			"sort-order": {
				type: "string",
				description: "Sort order.",
				choices: ["ASC", "DESC"],
			},
			limit: {
				type: "number",
				description: "Limits the number of CVEs returned, up to 100.",
				defaultDescription: "20",
			},
			offset: {
				type: "number",
				description: "Skips the specified number of CVEs, up to 1,000,000.",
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
		.coerce("score-min", finiteNumber("--score-min"))
		.coerce("score-max", finiteNumber("--score-max"))
		.coerce("limit", finiteNumber("--limit"))
		.coerce("offset", finiteNumber("--offset"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List CVEs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves list",
				classification: {
					safeFlags: ["kev", "sort-by", "sort-order", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					query: argv["query"],
					severity: argv["severity"],
					state: argv["state"],
					kev: argv["kev"],
					assigner: argv["assigner"],
					cvssSource: argv["cvss-source"],
					scoreMin: argv["score-min"],
					scoreMax: argv["score-max"],
					dateRange: argv["date-range"],
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					sortBy: argv["sort-by"],
					sortOrder: argv["sort-order"],
					limit: argv["limit"],
					offset: argv["offset"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar cves list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/cves`,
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
