import operation from "../../_operations/radar/bots/list.js";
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
		yargs.usage("$0 radar bots list\n\nRetrieves a list of bots."),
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
			"bot-category": {
				type: "string",
				description:
					"Filters results by bot category. `ACCESSIBILITY`, `AGGREGATOR`, `AI_SEARCH`, `ARCHIVER`, `SOCIAL_MEDIA_MARKETING` and `WEBHOOKS` are deprecated legacy categories that match only that exact category.",
				choices: [
					"ACADEMIC_RESEARCH",
					"ADVERTISING_AND_MARKETING",
					"AI_ASSISTANT",
					"AI_CRAWLER",
					"COMMERCE",
					"FEED_FETCHER",
					"MONITORING_AND_ANALYTICS",
					"OTHER",
					"PAGE_PREVIEW",
					"SEARCH_ENGINE_CRAWLER",
					"SEARCH_ENGINE_OPTIMIZATION",
					"SECURITY",
					"ACCESSIBILITY",
					"AGGREGATOR",
					"AI_SEARCH",
					"ARCHIVER",
					"SOCIAL_MEDIA_MARKETING",
					"WEBHOOKS",
				],
			},
			"bot-operator": {
				type: "string",
				description: "Filters results by bot operator.",
			},
			kind: {
				type: "string",
				description:
					"Filters results by bot kind. Deprecated: the Verified Bot / Signed Agent distinction is being removed.",
				deprecated: true,
				choices: ["AGENT", "BOT"],
			},
			"bot-verification-status": {
				type: "string",
				description: "Filters results by bot verification status.",
				choices: ["VERIFIED"],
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
		.coerce("offset", finiteNumber("--offset"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List bots",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar bots list",
				classification: {
					safeFlags: [
						"bot-category",
						"kind",
						"bot-verification-status",
						"format",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					offset: argv["offset"],
					botCategory: argv["bot-category"],
					botOperator: argv["bot-operator"],
					kind: argv["kind"],
					botVerificationStatus: argv["bot-verification-status"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar bots list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/bots`,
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
