import operation from "../../_operations/radar/ranking/top.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * top command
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
			"$0 radar ranking top\n\nRetrieves the top or trending domains based on their rank. Popular domains are domains of broad appeal based on how people use the Internet. Trending domains are domains that are generating a surge in interest. For more information on top domains, see https://blog.cloudflare.com/radar-domain-rankings/."
		),
		{
			limit: {
				type: "number",
				description: "Limits the number of objects returned in the response.",
			},
			name: {
				type: "string",
				array: true,
				description: "Array of names used to label the series in the response.",
			},
			location: {
				type: "string",
				array: true,
				description:
					"Filters results by location. Specify a comma-separated list of alpha-2 location codes.",
			},
			"domain-category": {
				type: "string",
				array: true,
				description: "Filters results by domain category.",
			},
			date: {
				type: "string",
				array: true,
				description: "Filters results by the specified array of dates.",
			},
			"ranking-type": {
				type: "string",
				description: "The ranking type.",
				choices: ["POPULAR", "TRENDING_RISE", "TRENDING_STEADY"],
				defaultDescription: '"POPULAR"',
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
	).coerce("limit", finiteNumber("--limit"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "top",
	describe: "Get top or trending domains",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar ranking top",
				classification: {
					safeFlags: ["ranking-type", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					name: argv["name"],
					location: argv["location"],
					domainCategory: argv["domain-category"],
					date: argv["date"],
					rankingType: argv["ranking-type"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar ranking top",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/ranking/top`,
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
