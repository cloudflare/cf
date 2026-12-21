import operation from "../../_operations/radar/search/global.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * global command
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
			"$0 radar search global\n\nSearches for locations, autonomous systems, reports, bots, bot operators, certificate logs, certificate authorities, industries, verticals, CVEs and Zero Wire briefings. Location names can be localized by sending an `Accept-Language` HTTP header with a BCP 47 language tag (e.g., `Accept-Language: pt-PT`). The full quality-value chain is supported (e.g., `pt-PT,pt;q=0.9,en;q=0.8`). ASN, ADM1 and ADM2 results include an `entity` with details about the matched entity."
		),
		{
			limit: {
				type: "number",
				description: "Limits the number of objects returned in the response.",
				defaultDescription: "5",
			},
			"limit-per-group": {
				type: "number",
				description: "Limits the number of objects per search category.",
			},
			query: {
				type: "string",
				description: "String used to perform the search operation.",
				demandOption: true,
			},
			include: {
				type: "string",
				array: true,
				description: "Search types included in results.",
				choices: [
					"ADM1S",
					"ASNS",
					"BOTS",
					"BOT_OPERATORS",
					"CERTIFICATE_AUTHORITIES",
					"CERTIFICATE_LOGS",
					"CVES",
					"ORIGINS",
					"ORIGIN_REGIONS",
					"INDUSTRIES",
					"LOCATIONS",
					"NOTEBOOKS",
					"TLDS",
					"VERTICALS",
					"ZERO_WIRE_BRIEFINGS",
				],
			},
			exclude: {
				type: "string",
				array: true,
				description: "Search types excluded from results.",
				choices: [
					"ADM1S",
					"ASNS",
					"BOTS",
					"BOT_OPERATORS",
					"CERTIFICATE_AUTHORITIES",
					"CERTIFICATE_LOGS",
					"CVES",
					"ORIGINS",
					"ORIGIN_REGIONS",
					"INDUSTRIES",
					"LOCATIONS",
					"NOTEBOOKS",
					"TLDS",
					"VERTICALS",
					"ZERO_WIRE_BRIEFINGS",
				],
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
		.coerce("limit", finiteNumber("--limit"))
		.coerce("limit-per-group", finiteNumber("--limit-per-group"))
		.coerce("include", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("exclude", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "global",
	describe: "Search for locations, ASes, reports, and more",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar search global",
				classification: {
					safeFlags: ["format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					limitPerGroup: argv["limit-per-group"],
					query: argv["query"],
					include: argv["include"],
					exclude: argv["exclude"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar search global",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/search/global`,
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
