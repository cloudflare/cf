import operation from "../../../_operations/radar/zero-wire/briefings/list.js";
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
			"$0 radar zero-wire briefings list\n\nRetrieves Cloudforce One's published Zero Wire vulnerability briefings, latest update first: what each threat is, why it matters and what to do. `totalCount` is how many briefings match the query and filters."
		),
		{
			query: {
				type: "string",
				description:
					"Searches briefings' text and tags by meaning and keywords, up to the 50 best matches, before the filters apply. They stay in latest-update order.",
			},
			tag: {
				type: "string",
				array: true,
				description:
					"Filters briefings by topic tag, by name or slug (`Node.js` or `node-js`). Keeps briefings with any of them.",
			},
			cve: {
				type: "string",
				description: "Filters briefings covering this CVE.",
			},
			"main-action": {
				type: "string",
				array: true,
				description: "Filters briefings by the reader's main action.",
				choices: ["PATCH", "ASSESS", "UPDATE", "REVIEW"],
			},
			limit: {
				type: "number",
				description: "Limits the number of briefings returned, up to 100.",
				defaultDescription: "20",
			},
			offset: {
				type: "number",
				description:
					"Skips the specified number of objects before fetching the results.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("main-action", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("limit", finiteNumber("--limit"))
		.coerce("offset", finiteNumber("--offset"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Zero Wire briefings",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar zero-wire briefings list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					query: argv["query"],
					tag: argv["tag"],
					cve: argv["cve"],
					mainAction: argv["main-action"],
					limit: argv["limit"],
					offset: argv["offset"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar zero-wire briefings list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/zero_wire/briefings`,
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
