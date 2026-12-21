import operation from "../../_operations/o11y/shared-queries/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 o11y shared-queries create\n\nShared queries store the results of a previously run query, allowing you to share the results with others."
		),
		{
			chart: {
				type: "boolean",
				description: "When true, includes time-series data in the response.",
			},
			"chart-type": {
				type: "string",
				description:
					"Controls the SQL shape and response payload for the 'calculations' view. Omitted or 'timeseries_and_aggregate': current behaviour — both the time-series and aggregate queries. 'timeseries': time-series only. 'aggregate': aggregate only. 'distribution': a bucketed 2D histogram (time × value buckets) returned in 'distribution' instead of 'calculations'. 'distribution' is not compatible with 'compare' — combining them returns a 400.",
				choices: [
					"timeseries_and_aggregate",
					"timeseries",
					"aggregate",
					"distribution",
				],
			},
			compare: {
				type: "boolean",
				description:
					"When true, includes a comparison dataset from the previous time period of equal length.",
			},
			"distribution-scale": {
				type: "string",
				description:
					"Value-axis bucketing for chartType 'distribution'. Omitted or 'log': geometric buckets, best for heavy-tailed latency. 'linear': fixed-width buckets, clearer for narrow or additive ranges. Ignored for other chartTypes. The response echoes the scheme used in distribution.bucketMode.",
				choices: ["log", "linear"],
			},
			preview: {
				type: "boolean",
				description:
					"When true, executes the query without persisting the results. Useful for validation or previewing.",
				defaultDescription: "false",
			},
			granularity: {
				type: "number",
				description:
					"Time-series bucket size in milliseconds (minimum 1000ms, clamped to at most 2000 buckets for the requested timeframe). Omit to auto-detect (~60 buckets).",
			},
			"ignore-series": {
				type: "boolean",
				description:
					"When true, omits time-series data from the response and returns only aggregated values. Reduces response size when series are not needed.",
				defaultDescription: "false",
			},
			limit: {
				type: "number",
				description:
					"Maximum number of events to return when view is 'events'. Also controls the number of group-by rows when view is 'calculations'.",
				defaultDescription: "50",
			},
			offset: {
				type: "string",
				description:
					"Cursor for pagination in event, trace, invocation, and agent views. Pass the $metadata.id of the last event, the trace cursor, or AgentRun.id to fetch the next page.",
			},
			"offset-by": {
				type: "number",
				description:
					"Numeric offset for paginating grouped/pattern results (top-N lists). Use together with limit. Not used by cursor-based pagination.",
			},
			"offset-direction": {
				type: "string",
				description:
					"Pagination direction: 'next' for forward, 'prev' for backward.",
			},
			"parameters-calculations": {
				type: "string",
				description:
					'Aggregation calculations to compute (e.g. count, avg, p99). Each calculation produces aggregate values and optional time-series data. Provide as a JSON array of objects. Shape: [({"operator": "count" | "COUNT", "alias"?: string, "key"?: string, "keyType"?: "string" | "number" | "boolean"} | ...more)]. ? marks optional keys.',
			},
			"parameters-datasets": {
				type: "string",
				array: true,
				description:
					"Datasets to query. Leave empty to query all available datasets.",
			},
			"parameters-filter-combination": {
				type: "string",
				description:
					"Logical operator for combining top-level filters: 'and' (all must match) or 'or' (any must match). Defaults to 'and'.",
				choices: ["and", "or", "AND", "OR"],
			},
			"parameters-filters": {
				type: "string",
				description:
					'Filters to narrow query results. Use the keys and values endpoints to discover available fields before building filters. Supports nested groups via kind: \'group\'. Maximum nesting depth is 4. Provide as a JSON array of objects. Shape: [({"filterCombination": "and" | "or" | "AND" | ...more, "filters": [{...}], "kind": "group"} | ...more)].',
			},
			"parameters-group-bys": {
				type: "string",
				description:
					'Fields to group calculation results by. Only applicable when the query view is \'calculations\'. Produces per-group aggregate values. Provide as a JSON array of objects. Shape: [{"type": "string" | "number" | "boolean", "value": string}].',
			},
			"parameters-havings": {
				type: "string",
				description:
					'Post-aggregation filters applied to calculation results. Use to filter groups after aggregation (e.g. only groups where count > 100). Provide as a JSON array of objects. Shape: [{"key": string, "operation": "eq" | "neq" | "gt" | ...more, "value": number}].',
			},
			"parameters-limit": {
				type: "number",
				description:
					"Maximum number of group-by rows to return in calculation results. A value of 10 is a sensible default for most use cases.",
			},
			"parameters-needle-is-regex": {
				type: "boolean",
				description:
					"When true, treats the value as a regular expression (RE2 syntax).",
			},
			"parameters-needle-match-case": {
				type: "boolean",
				description:
					"When true, performs a case-sensitive search. Defaults to case-insensitive.",
			},
			"parameters-order-by-order": {
				type: "string",
				description:
					"Sort direction: 'asc' for ascending, 'desc' for descending.",
				choices: ["asc", "desc"],
			},
			"parameters-order-by-value": {
				type: "string",
				description:
					"Alias of the calculation to order results by. Must match the alias (or operator) of a calculation in the query.",
			},
			"query-id": {
				type: "string",
				description:
					"Identifier for the query. Always required, including for ad-hoc queries that provide parameters inline. When parameters are omitted, this ID is used to load a previously saved query's parameters. When providing parameters inline, pass any identifier (e.g. an ad-hoc ID); it is not used to look up a saved query.",
			},
			"timeframe-from": {
				type: "number",
				description:
					"Start timestamp for the query timeframe. Unix timestamp in milliseconds",
			},
			"timeframe-to": {
				type: "number",
				description:
					"End timestamp for the query timeframe. Unix timestamp in milliseconds",
			},
			view: {
				type: "string",
				description:
					"Controls the shape of the response. 'events': individual log lines matching the query. 'calculations': aggregated metrics (count, avg, p99, etc.) with optional group-by breakdowns and time-series. 'invocations': events grouped by request ID. 'traces': distributed trace list (and optionally summaries when chart is true). 'trace-summaries': slowest distributed trace summaries for the scatter chart. 'agents': agent-specific trace summaries.",
				choices: [
					"traces",
					"trace-summaries",
					"events",
					"calculations",
					"invocations",
					"requests",
					"agents",
				],
				defaultDescription: '"calculations"',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Create a sharable link to a query result.",
			},
		}
	)
		.coerce("granularity", finiteNumber("--granularity"))
		.coerce("limit", finiteNumber("--limit"))
		.coerce("offset-by", finiteNumber("--offset-by"))
		.coerce("parameters-limit", finiteNumber("--parameters-limit"))
		.coerce("timeframe-from", finiteNumber("--timeframe-from"))
		.coerce("timeframe-to", finiteNumber("--timeframe-to"))
		.check((argv) => {
			const groupSet = [
				"parameters-order-by-order",
				"parameters-order-by-value",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["parameters-order-by-value"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --parameters-order-by-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a sharable link to a query result",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y shared-queries create",
				classification: {
					safeFlags: [
						"chart",
						"chart-type",
						"compare",
						"distribution-scale",
						"preview",
						"ignore-series",
						"parameters-filter-combination",
						"parameters-needle-is-regex",
						"parameters-needle-match-case",
						"parameters-order-by-order",
						"view",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["query-id"] === undefined) {
						argv["query-id"] = await promptForRequiredField(
							"query-id",
							"Identifier for the query. Always required, including for ad-hoc queries that provide parameters inline. When parameters are omitted, this ID is used to load a previously saved query's parameters. When providing parameters inline, pass any identifier (e.g. an ad-hoc ID); it is not used to look up a saved query."
						);
					}
					if (argv["timeframe-from"] === undefined) {
						throw new Error(
							"--timeframe-from is required (or pass --body with this field set)."
						);
					}
					if (argv["timeframe-to"] === undefined) {
						throw new Error(
							"--timeframe-to is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y shared-queries create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workers/observability/shared/query`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										chart: argv["chart"],
										chartType: argv["chart-type"],
										compare: argv["compare"],
										distributionScale: argv["distribution-scale"],
										dry: argv["preview"],
										granularity: argv["granularity"],
										ignoreSeries: argv["ignore-series"],
										limit: argv["limit"],
										offset: argv["offset"],
										offsetBy: argv["offset-by"],
										offsetDirection: argv["offset-direction"],
										parameters: {
											calculations: parseObjectArray(
												argv["parameters-calculations"],
												"parameters-calculations"
											),
											datasets: argv["parameters-datasets"],
											filterCombination: argv["parameters-filter-combination"],
											filters: parseObjectArray(
												argv["parameters-filters"],
												"parameters-filters"
											),
											groupBys: parseObjectArray(
												argv["parameters-group-bys"],
												"parameters-group-bys"
											),
											havings: parseObjectArray(
												argv["parameters-havings"],
												"parameters-havings"
											),
											limit: argv["parameters-limit"],
											needle: {
												isRegex: argv["parameters-needle-is-regex"],
												matchCase: argv["parameters-needle-match-case"],
											},
											orderBy: {
												order: argv["parameters-order-by-order"],
												value: argv["parameters-order-by-value"],
											},
										},
										queryId: argv["query-id"],
										timeframe: {
											from: argv["timeframe-from"],
											to: argv["timeframe-to"],
										},
										view: argv["view"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					chart: argv["chart"],
					chartType: argv["chart-type"],
					compare: argv["compare"],
					distributionScale: argv["distribution-scale"],
					dry: argv["preview"],
					granularity: argv["granularity"],
					ignoreSeries: argv["ignore-series"],
					limit: argv["limit"],
					offset: argv["offset"],
					offsetBy: argv["offset-by"],
					offsetDirection: argv["offset-direction"],
					parameters: {
						calculations: parseObjectArray(
							argv["parameters-calculations"],
							"parameters-calculations"
						),
						datasets: argv["parameters-datasets"],
						filterCombination: argv["parameters-filter-combination"],
						filters: parseObjectArray(
							argv["parameters-filters"],
							"parameters-filters"
						),
						groupBys: parseObjectArray(
							argv["parameters-group-bys"],
							"parameters-group-bys"
						),
						havings: parseObjectArray(
							argv["parameters-havings"],
							"parameters-havings"
						),
						limit: argv["parameters-limit"],
						needle: {
							isRegex: argv["parameters-needle-is-regex"],
							matchCase: argv["parameters-needle-match-case"],
						},
						orderBy: {
							order: argv["parameters-order-by-order"],
							value: argv["parameters-order-by-value"],
						},
					},
					queryId: argv["query-id"],
					timeframe: {
						from: argv["timeframe-from"],
						to: argv["timeframe-to"],
					},
					view: argv["view"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
