import operation from "../../../../_operations/cloudforce-one/priority-intelligence/interests/backtests/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one priority-intelligence interests backtests create\n\nUses bounded full-span top-N candidates and daily event-date buckets. Results are conservative rather than an exact historical replay."
		)
		.option("as-of", { type: "string", description: "The as_of field" })
		.option("backtest-days", {
			type: "number",
			description: "The backtest_days field",
			defaultDescription: "30",
		})
		.coerce("backtest-days", finiteNumber("--backtest-days"))
		.option("candidate-limit", {
			type: "number",
			description: "The candidate_limit field",
		})
		.coerce("candidate-limit", finiteNumber("--candidate-limit"))
		.option("dataset-ids", {
			type: "string",
			array: true,
			description: "The dataset_ids field",
		})
		.option("emerging-min-current-count", {
			type: "number",
			description: "The emerging_min_current_count field",
		})
		.coerce(
			"emerging-min-current-count",
			finiteNumber("--emerging-min-current-count")
		)
		.option("established-min-absolute-delta", {
			type: "number",
			description: "The established_min_absolute_delta field",
		})
		.coerce(
			"established-min-absolute-delta",
			finiteNumber("--established-min-absolute-delta")
		)
		.option("established-min-prior-count", {
			type: "number",
			description: "The established_min_prior_count field",
		})
		.coerce(
			"established-min-prior-count",
			finiteNumber("--established-min-prior-count")
		)
		.option("established-min-relative-delta", {
			type: "number",
			description: "The established_min_relative_delta field",
		})
		.coerce(
			"established-min-relative-delta",
			finiteNumber("--established-min-relative-delta")
		)
		.option("window-days", {
			type: "number",
			description: "The window_days field",
			defaultDescription: "7",
		})
		.coerce("window-days", finiteNumber("--window-days"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Backtest account-interest change detection",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command:
					"cloudforce-one priority-intelligence interests backtests create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command:
							"cf cloudforce-one priority-intelligence interests backtests create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/priority-intelligence/interests/backtests`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										as_of: argv["as-of"],
										backtest_days: argv["backtest-days"],
										candidate_limit: argv["candidate-limit"],
										dataset_ids: argv["dataset-ids"],
										emerging_min_current_count:
											argv["emerging-min-current-count"],
										established_min_absolute_delta:
											argv["established-min-absolute-delta"],
										established_min_prior_count:
											argv["established-min-prior-count"],
										established_min_relative_delta:
											argv["established-min-relative-delta"],
										window_days: argv["window-days"],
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
					as_of: argv["as-of"],
					backtest_days: argv["backtest-days"],
					candidate_limit: argv["candidate-limit"],
					dataset_ids: argv["dataset-ids"],
					emerging_min_current_count: argv["emerging-min-current-count"],
					established_min_absolute_delta:
						argv["established-min-absolute-delta"],
					established_min_prior_count: argv["established-min-prior-count"],
					established_min_relative_delta:
						argv["established-min-relative-delta"],
					window_days: argv["window-days"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
