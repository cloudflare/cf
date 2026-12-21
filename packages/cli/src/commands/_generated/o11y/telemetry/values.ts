import operation from "../../_operations/o11y/telemetry/values.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * values command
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
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 o11y telemetry values\n\nList unique values found in your events."
		),
		{
			datasets: {
				type: "string",
				array: true,
				description: "Leave this empty to use the default datasets",
			},
			filters: {
				type: "string",
				description:
					'Apply filters before listing values. Supports nested groups via kind: \'group\'. Maximum nesting depth is 4. Provide as a JSON array of objects. Shape: [({"filterCombination": "and" | "or" | "AND" | ...more, "filters": [{...}], "kind": "group"} | ...more)].',
				defaultDescription: "[]",
			},
			key: { type: "string", description: "The key field" },
			limit: {
				type: "number",
				description: "The limit field",
				defaultDescription: "50",
			},
			"needle-is-regex": {
				type: "boolean",
				description:
					"When true, treats the value as a regular expression (RE2 syntax).",
			},
			"needle-match-case": {
				type: "boolean",
				description:
					"When true, performs a case-sensitive search. Defaults to case-insensitive.",
			},
			"timeframe-from": {
				type: "number",
				description: "The timeframe.from field",
			},
			"timeframe-to": { type: "number", description: "The timeframe.to field" },
			type: {
				type: "string",
				description: "The type field",
				choices: ["string", "boolean", "number"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Retrieve values from your telemetry events.",
			},
		}
	)
		.coerce("limit", finiteNumber("--limit"))
		.coerce("timeframe-from", finiteNumber("--timeframe-from"))
		.coerce("timeframe-to", finiteNumber("--timeframe-to"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "values",
	describe: "List values",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y telemetry values",
				classification: {
					safeFlags: [
						"needle-is-regex",
						"needle-match-case",
						"type",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["datasets"] === undefined) {
						throw new Error(
							"--datasets is required (or pass --body with this field set)."
						);
					}
					if (argv["key"] === undefined) {
						argv["key"] = await promptForRequiredField("key", "The key field");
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
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredEnumField(
							"type",
							"The type field",
							["string", "boolean", "number"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y telemetry values",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workers/observability/telemetry/values`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										datasets: argv["datasets"],
										filters: parseObjectArray(argv["filters"], "filters"),
										key: argv["key"],
										limit: argv["limit"],
										needle: {
											isRegex: argv["needle-is-regex"],
											matchCase: argv["needle-match-case"],
										},
										timeframe: {
											from: argv["timeframe-from"],
											to: argv["timeframe-to"],
										},
										type: argv["type"],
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
					datasets: argv["datasets"],
					filters: parseObjectArray(argv["filters"], "filters"),
					key: argv["key"],
					limit: argv["limit"],
					needle: {
						isRegex: argv["needle-is-regex"],
						matchCase: argv["needle-match-case"],
					},
					timeframe: {
						from: argv["timeframe-from"],
						to: argv["timeframe-to"],
					},
					type: argv["type"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
