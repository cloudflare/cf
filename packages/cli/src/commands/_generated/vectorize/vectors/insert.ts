import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * insert command
 * @generated from apis/overlays/vectorize.ts
 */
import type { Argv, CommandModule } from "yargs";
import { queryString } from "#api";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 vectorize vectors insert <index-name>\n\nInserts vectors into the specified index and returns a mutation id corresponding to the vectors enqueued for insertion."
			)
			.positional("index-name", {
				type: "string",
				description: "Index name",
				demandOption: true,
			}),
		{
			"unparsable-behavior": {
				type: "string",
				description: "Behavior for ndjson parse failures.",
				choices: ["error", "discard"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "insert <index-name>",
	describe: "Insert Vectors",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "vectorize vectors insert",
				classification: {
					safeFlags: ["unparsable-behavior", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					"unparsable-behavior": argv["unparsable-behavior"],
				};
				if (argv.body === undefined && argv.file === undefined) {
					throw new Error(
						"--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
					);
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					const qs = queryString(Object.entries(queryParams));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf vectorize vectors insert",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "index-name": String(argv["index-name"] ?? "") },
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/vectorize/v2/indexes/${encodeURIComponent(String(argv["index-name"]))}/insert${qs ? "?" + qs : ""}`,
								{
									body: fileContent,
									headers: { "Content-Type": "application/x-ndjson" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/vectorize/v2/indexes/${encodeURIComponent(String(argv["index-name"]))}/insert${qs ? "?" + qs : ""}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/x-ndjson" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					const qs = queryString(Object.entries(queryParams));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf vectorize vectors insert",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "index-name": String(argv["index-name"] ?? "") },
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/vectorize/v2/indexes/${encodeURIComponent(String(argv["index-name"]))}/insert${qs ? "?" + qs : ""}`,
								{
									body: bodyData,
									headers: { "Content-Type": "application/x-ndjson" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/vectorize/v2/indexes/${encodeURIComponent(String(argv["index-name"]))}/insert${qs ? "?" + qs : ""}`,
							{
								body: bodyData,
								headers: { "Content-Type": "application/x-ndjson" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
			}
		),
};

export default command;
