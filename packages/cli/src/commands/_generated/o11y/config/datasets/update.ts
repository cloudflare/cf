import operation from "../../../_operations/o11y/config/datasets/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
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
		yargs
			.usage(
				"$0 o11y config datasets update <dataset>\n\nCreate or replace one dataset's observability config."
			)
			.positional("dataset", {
				type: "string",
				description: "The dataset name, as listed by the datasets endpoint.",
				demandOption: true,
			}),
		{
			"dataset-config-invocation-logs": {
				type: "boolean",
				description:
					"workers-logs: whether each invocation gets a log with its request and response details.",
			},
			"dataset-config-redact-query-string": {
				type: "boolean",
				description:
					"workers-logs, workers-traces: whether URL query strings are removed before they're stored.",
			},
			enabled: {
				type: "boolean",
				description:
					"Whether the data is collected. Turning it off keeps `send_to` for when it's turned back on.",
			},
			"head-sampling-rate": {
				type: "number",
				description: "Ratio of events kept, from 0 to 1. Defaults to 1.",
			},
			overrides: {
				type: "string",
				description:
					'Settings for matching resources. Fields set here replace the dataset\'s values, except config, which is merged key by key; the rest are inherited. Provide as a JSON array of objects. Shape: [{"match": {...}, "config"?: {...}, "enabled"?: boolean, "head_sampling_rate"?: number, "send_to"?: [{...}]}]. ? marks optional keys.',
			},
			"send-to": {
				type: "string",
				description:
					'Where the data goes: Cloudflare, your destinations, or both. Needs at least one place while the data is collected. Provide as a JSON array of objects. Shape: [({"type": "cloudflare"} | {"name": string, "type": "destination"})].',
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
		}
	).coerce("head-sampling-rate", finiteNumber("--head-sampling-rate"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <dataset>",
	describe: "Replace dataset observability config",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y config datasets update",
				classification: {
					safeFlags: [
						"dataset-config-invocation-logs",
						"dataset-config-redact-query-string",
						"enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["send-to"] === undefined) {
						throw new Error(
							"--send-to is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf o11y config datasets update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/observability/config/datasets/${argv["dataset"] == null ? "<dataset>" : encodeURIComponent(String(argv["dataset"]))}`,
						pathParams: { dataset: String(argv["dataset"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										config: {
											invocation_logs: argv["dataset-config-invocation-logs"],
											redact_query_string:
												argv["dataset-config-redact-query-string"],
										},
										enabled: argv["enabled"],
										head_sampling_rate: argv["head-sampling-rate"],
										overrides: parseObjectArray(argv["overrides"], "overrides"),
										send_to: parseObjectArray(argv["send-to"], "send-to"),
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							dataset: argv["dataset"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					config: {
						invocation_logs: argv["dataset-config-invocation-logs"],
						redact_query_string: argv["dataset-config-redact-query-string"],
					},
					enabled: argv["enabled"],
					head_sampling_rate: argv["head-sampling-rate"],
					overrides: parseObjectArray(argv["overrides"], "overrides"),
					send_to: parseObjectArray(argv["send-to"], "send-to"),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						dataset: argv["dataset"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
