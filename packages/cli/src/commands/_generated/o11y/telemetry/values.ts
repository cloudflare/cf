import operation from "../../_operations/o11y/telemetry/values.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * values command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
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
	return yargs
		.usage(
			"$0 o11y telemetry values\n\nList unique values found in your events."
		)
		.option("datasets", {
			type: "string",
			array: true,
			description: "Leave this empty to use the default datasets",
		})
		.option("filters", {
			type: "string",
			description:
				'Apply filters before listing values. Supports nested groups via kind: \'group\'. Maximum nesting depth is 4. Provide as a JSON array of objects. Shape: [({"filterCombination": "and" | "or" | "AND" | ...more, "filters": [{...}], "kind": "group"} | ...more)].',
		})
		.option("key", { type: "string", description: "The key field" })
		.option("limit", {
			type: "number",
			description: "The limit field",
			default: 50,
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("needle-is-regex", {
			type: "boolean",
			description:
				"When true, treats the value as a regular expression (RE2 syntax).",
		})
		.option("needle-match-case", {
			type: "boolean",
			description:
				"When true, performs a case-sensitive search. Defaults to case-insensitive.",
		})
		.option("timeframe-from", {
			type: "number",
			description: "The timeframe.from field",
		})
		.coerce("timeframe-from", finiteNumber("--timeframe-from"))
		.option("timeframe-to", {
			type: "number",
			description: "The timeframe.to field",
		})
		.coerce("timeframe-to", finiteNumber("--timeframe-to"))
		.option("type", {
			type: "string",
			description: "The type field",
			choices: ["string", "boolean", "number"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Retrieve values from your telemetry events.",
		});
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
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await client.preview(
							operation,
							{ body: bodyData, account_id: accountId },
							{
								command: "cf o11y telemetry values",
								path: "/accounts/{account_id}/workers/observability/telemetry/values",
								pathParams: {},
							}
						);
						return;
					}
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
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf o11y telemetry values",
							path: "/accounts/{account_id}/workers/observability/telemetry/values",
							pathParams: {},
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
