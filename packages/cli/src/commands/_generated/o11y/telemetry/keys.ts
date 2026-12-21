import operation from "../../_operations/o11y/telemetry/keys.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * keys command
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
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 o11y telemetry keys\n\nList all the keys in your telemetry events."
		),
		{
			datasets: {
				type: "string",
				array: true,
				description: "Leave this empty to use the default datasets",
				defaultDescription: "[]",
			},
			filters: {
				type: "string",
				description:
					'Apply filters to narrow key discovery. Supports nested groups via kind: \'group\'. Maximum nesting depth is 4. Provide as a JSON array of objects. Shape: [({"filterCombination": "and" | "or" | "AND" | ...more, "filters": [{...}], "kind": "group"} | ...more)].',
				defaultDescription: "[]",
			},
			from: { type: "number", description: "The from field" },
			"key-needle-is-regex": {
				type: "boolean",
				description:
					"When true, treats the value as a regular expression (RE2 syntax).",
			},
			"key-needle-match-case": {
				type: "boolean",
				description:
					"When true, performs a case-sensitive search. Defaults to case-insensitive.",
			},
			limit: {
				type: "number",
				description:
					"Advanced usage: set limit=1000+ to retrieve comprehensive key options without needing additional filtering.",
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
			to: { type: "number", description: "The to field" },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Find keys in your telemetry events matching a specific filter or needle.",
			},
		}
	)
		.coerce("from", finiteNumber("--from"))
		.coerce("limit", finiteNumber("--limit"))
		.coerce("to", finiteNumber("--to"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "keys",
	describe: "List keys",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y telemetry keys",
				classification: {
					safeFlags: [
						"key-needle-is-regex",
						"key-needle-match-case",
						"needle-is-regex",
						"needle-match-case",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y telemetry keys",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/workers/observability/telemetry/keys`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										datasets: argv["datasets"],
										filters: parseObjectArray(argv["filters"], "filters"),
										from: argv["from"],
										keyNeedle: {
											isRegex: argv["key-needle-is-regex"],
											matchCase: argv["key-needle-match-case"],
										},
										limit: argv["limit"],
										needle: {
											isRegex: argv["needle-is-regex"],
											matchCase: argv["needle-match-case"],
										},
										to: argv["to"],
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

				// Assemble request body from individual flags
				const bodyData = compactBody({
					datasets: argv["datasets"],
					filters: parseObjectArray(argv["filters"], "filters"),
					from: argv["from"],
					keyNeedle: {
						isRegex: argv["key-needle-is-regex"],
						matchCase: argv["key-needle-match-case"],
					},
					limit: argv["limit"],
					needle: {
						isRegex: argv["needle-is-regex"],
						matchCase: argv["needle-match-case"],
					},
					to: argv["to"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
