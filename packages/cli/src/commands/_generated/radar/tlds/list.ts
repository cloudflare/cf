import operation from "../../_operations/radar/tlds/list.js";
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
		yargs.usage("$0 radar tlds list\n\nRetrieves a list of TLDs."),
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
			"tld-manager": {
				type: "string",
				description: "Filters results by TLD manager.",
			},
			"tld-type": {
				type: "string",
				description:
					"Filters results by TLD type. GENERIC_RESTRICTED and SPONSORED are deprecated and return no results, as IANA consolidated them into GENERIC. INFRASTRUCTURE is deprecated, as IANA reclassified .arpa as SPECIAL_USE.",
				choices: [
					"GENERIC",
					"COUNTRY_CODE",
					"SPECIAL_USE",
					"GENERIC_RESTRICTED",
					"INFRASTRUCTURE",
					"SPONSORED",
				],
			},
			tld: {
				type: "string",
				description:
					"Filters results by top-level domain. Specify a comma-separated list of TLDs.",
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
	describe: "List TLDs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar tlds list",
				classification: {
					safeFlags: ["tld-type", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					offset: argv["offset"],
					tldManager: argv["tld-manager"],
					tldType: argv["tld-type"],
					tld: argv["tld"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar tlds list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/tlds`,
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
