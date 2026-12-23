import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * query command
 * @generated from apis/overlays/sql.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import {
	compactBody,
	mergeBodyPositionals,
	parseBody,
	setNestedValue,
} from "#lib/body-parser.js";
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
				"$0 sql query <query>\n\nExecutes a SQL query scoped to the account in the path. The account is taken from the URL path, so no account scope is needed in the SQL or JSON body. During the migration period, an explicitly supplied account scope is deprecated and must match the path account. Any requested zones must belong to that account. Query parameters, time ranges, output formats, authorization, and responses follow the legacy query endpoint."
			)
			.positional("query", {
				type: "string",
				description:
					"SQL query to execute. A trailing FORMAT selects JSON, JSONEachRow, TabSeparated, or TSV output on any dataset. ",
				demandOption: true,
			}),
		{
			"scope-account": {
				type: "string",
				description:
					"Deprecated. Use the account-scoped SQL endpoint, which takes the account from the URL path, and omit this field. During the migration period it remains accepted and must be a 32-character lowercase hex string; on an account-scoped request it must match the path account.\n",
				deprecated: true,
			},
			"scope-zone": {
				type: "string",
				description:
					"Zone tag used to authorize and scope the query. Must be a 32-character lowercase hex string.\n",
			},
			"time-until": {
				type: "string",
				description:
					"Inclusive upper bound for the dataset's timestamp column.",
			},
			"time-since": {
				type: "string",
				description:
					"Inclusive lower bound for the dataset's timestamp column.",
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
	)
		.conflicts("scope-account", ["scope-zone"])
		.conflicts("scope-zone", ["scope-account"])
		.check((argv) => {
			const groupSet = ["time-until", "time-since"].some(
				(k) => argv[k] !== undefined
			);
			if (!argv.body && groupSet) {
				const missing = ["time-since"].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when one of --time-until, --time-since is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "query <query>",
	describe: "Query analytics datasets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "sql query",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.file !== undefined
						? undefined
						: argv.body !== undefined
							? mergeBodyPositionals(parseBody(argv.body), [
									{ name: "query", field: "query", value: argv["query"] },
								])
							: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf sql query",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/analytics/sql`,
								{ body: fileContent, headers: { "Content-Type": "text/plain" } }
							),
						});
						return;
					}
					const result = await withProgress(`Loading`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/analytics/sql`,
							{ body: fileContent, headers: { "Content-Type": "text/plain" } }
						)
					);
					formatOutput(result, { successLabel: `Loaded` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf sql query",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/analytics/sql`,
								{ body: bodyData }
							),
						});
						return;
					}
					const result = await withProgress(`Loading`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/analytics/sql`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Loaded` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["scope-account"] !== undefined)
					setNestedValue(
						bodyData,
						["scope", "accountTag"],
						argv["scope-account"]
					);
				if (argv["scope-zone"] !== undefined)
					setNestedValue(bodyData, ["scope", "zoneTag"], argv["scope-zone"]);
				if (argv["time-until"] !== undefined)
					setNestedValue(bodyData, ["time_range", "end"], argv["time-until"]);
				if (argv["time-since"] !== undefined)
					setNestedValue(bodyData, ["time_range", "start"], argv["time-since"]);
				if (argv["query"] !== undefined) bodyData["query"] = argv["query"];
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf sql query",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: prepareApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/analytics/sql`,
							{ body: bodyData }
						),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/analytics/sql`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
