import operation from "../../_operations/o11y/queries/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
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
		yargs
			.usage("$0 o11y queries edit <queryId>\n\nUpdate saved query.")
			.positional("query-id", {
				type: "string",
				description: "QueryId",
				demandOption: true,
			}),
		{
			description: { type: "string", description: "The description field" },
			name: { type: "string", description: "Query name" },
			"parameters-calculations": {
				type: "string",
				description:
					'Create Calculations to compute as part of the query. Provide as a JSON array of objects. Shape: [({"operator": "count" | "COUNT", "alias"?: string, "key"?: string, "keyType"?: "string" | "number" | "boolean"} | ...more)]. ? marks optional keys.',
			},
			"parameters-datasets": {
				type: "string",
				array: true,
				description:
					"Set the Datasets to query. Leave it empty to query all the datasets.",
			},
			"parameters-filter-combination": {
				type: "string",
				description:
					"Set a Flag to describe how to combine the filters on the query.",
				choices: ["and", "or", "AND", "OR"],
			},
			"parameters-filters": {
				type: "string",
				description:
					'Configure the Filters to apply to the query. Supports nested groups via kind: \'group\'. Provide as a JSON array of objects. Shape: [({"filterCombination": "and" | "or" | "AND" | ...more, "filters": [{...}], "kind": "group"} | ...more)].',
			},
			"parameters-group-bys": {
				type: "string",
				description:
					'Define how to group the results of the query. Provide as a JSON array of objects. Shape: [{"type": "string" | "number" | "boolean", "value": string}].',
			},
			"parameters-havings": {
				type: "string",
				description:
					'Configure the Having clauses that filter on calculations in the query result. Provide as a JSON array of objects. Shape: [{"key": string, "operation": "eq" | "neq" | "gt" | ...more, "value": number}].',
			},
			"parameters-limit": {
				type: "number",
				description:
					"Set a limit on the number of results / records returned by the query",
			},
			"parameters-needle-is-regex": {
				type: "boolean",
				description: "The parameters.needle.isRegex field",
			},
			"parameters-needle-match-case": {
				type: "boolean",
				description: "The parameters.needle.matchCase field",
			},
			"parameters-order-by-order": {
				type: "string",
				description: "Set the order of the results",
				choices: ["asc", "desc"],
			},
			"parameters-order-by-value": {
				type: "string",
				description: "Configure which Calculation to order the results by.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Specify the new contents of the query.",
			},
		}
	)
		.coerce("parameters-limit", finiteNumber("--parameters-limit"))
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
	command: "edit <queryId>",
	describe: "Update query",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y queries edit",
				classification: {
					safeFlags: [
						"parameters-filter-combination",
						"parameters-needle-is-regex",
						"parameters-needle-match-case",
						"parameters-order-by-order",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["description"] === undefined) {
						argv["description"] = await promptForRequiredField(
							"description",
							"The description field"
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField("name", "Query name");
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y queries edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workers/observability/queries/${argv["query-id"] == null ? "<query-id>" : encodeURIComponent(String(argv["query-id"]))}`,
						pathParams: { "query-id": String(argv["query-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											description: argv["description"],
											name: argv["name"],
											parameters: {
												calculations: parseObjectArray(
													argv["parameters-calculations"],
													"parameters-calculations"
												),
												datasets: argv["parameters-datasets"],
												filterCombination:
													argv["parameters-filter-combination"],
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
										},
										[],
										["parameters"]
									),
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							queryId: argv["query-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						description: argv["description"],
						name: argv["name"],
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
					},
					[],
					["parameters"]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						queryId: argv["query-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
