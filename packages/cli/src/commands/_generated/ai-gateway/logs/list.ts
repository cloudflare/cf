import operation from "../../_operations/ai-gateway/logs/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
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
			"$0 ai-gateway logs list\n\nLists request/response log entries for the AI gateway with filtering and pagination."
		),
		{
			"gateway-id": {
				type: "string",
				description: "Unique identifier of the AI Gateway within the account.",
				demandOption: true,
			},
			search: {
				type: "string",
				description: "Free-text search over log metadata.",
			},
			page: {
				type: "number",
				description:
					"Page number, from 1. A high page reads every page before it again. To read further back in a listing sorted by created_at, ask for page 1 again with a created_at lt filter set to the created_at of the last log returned. Logs in the same millisecond as that log can be left out: to include them, set the filter 1 ms later and drop the logs already returned.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Per page",
				defaultDescription: "20",
			},
			"order-by": {
				type: "string",
				description: "Order by",
				choices: [
					"created_at",
					"provider",
					"model",
					"model_type",
					"success",
					"cached",
				],
				defaultDescription: '"created_at"',
			},
			"order-by-direction": {
				type: "string",
				description: "Order by direction",
				choices: ["asc", "desc"],
				defaultDescription: '"desc"',
			},
			filters: { type: "string", array: true, description: "Filters" },
			"meta-info": { type: "boolean", description: "Meta info" },
			direction: {
				type: "string",
				description: "Direction",
				deprecated: true,
				choices: ["asc", "desc"],
			},
			"start-date": {
				type: "string",
				description: "Start date",
				deprecated: true,
			},
			"end-date": { type: "string", description: "End date", deprecated: true },
			"min-cost": { type: "number", description: "Min cost", deprecated: true },
			"max-cost": { type: "number", description: "Max cost", deprecated: true },
			"min-tokens-in": {
				type: "number",
				description: "Min tokens in",
				deprecated: true,
			},
			"max-tokens-in": {
				type: "number",
				description: "Max tokens in",
				deprecated: true,
			},
			"min-tokens-out": {
				type: "number",
				description: "Min tokens out",
				deprecated: true,
			},
			"max-tokens-out": {
				type: "number",
				description: "Max tokens out",
				deprecated: true,
			},
			"min-total-tokens": {
				type: "number",
				description: "Min total tokens",
				deprecated: true,
			},
			"max-total-tokens": {
				type: "number",
				description: "Max total tokens",
				deprecated: true,
			},
			"min-duration": {
				type: "number",
				description: "Min duration",
				deprecated: true,
			},
			"max-duration": {
				type: "number",
				description: "Max duration",
				deprecated: true,
			},
			feedback: {
				type: "string",
				description: "Feedback",
				deprecated: true,
				choices: ["-1", "0", "1"],
			},
			success: { type: "boolean", description: "Success", deprecated: true },
			cached: { type: "boolean", description: "Cached", deprecated: true },
			model: { type: "string", description: "Model filter.", deprecated: true },
			"model-type": {
				type: "string",
				description: "Model type",
				deprecated: true,
			},
			"ai-gateway-provider": {
				type: "string",
				description: "Provider",
				deprecated: true,
			},
			"request-content-type": {
				type: "string",
				description: "Request content type",
				deprecated: true,
			},
			"response-content-type": {
				type: "string",
				description: "Response content type",
				deprecated: true,
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"))
		.coerce("min-cost", finiteNumber("--min-cost"))
		.coerce("max-cost", finiteNumber("--max-cost"))
		.coerce("min-tokens-in", finiteNumber("--min-tokens-in"))
		.coerce("max-tokens-in", finiteNumber("--max-tokens-in"))
		.coerce("min-tokens-out", finiteNumber("--min-tokens-out"))
		.coerce("max-tokens-out", finiteNumber("--max-tokens-out"))
		.coerce("min-total-tokens", finiteNumber("--min-total-tokens"))
		.coerce("max-total-tokens", finiteNumber("--max-total-tokens"))
		.coerce("min-duration", finiteNumber("--min-duration"))
		.coerce("max-duration", finiteNumber("--max-duration"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Gateway Logs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway logs list",
				classification: {
					safeFlags: [
						"order-by",
						"order-by-direction",
						"meta-info",
						"direction",
						"feedback",
						"success",
						"cached",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					search: argv["search"],
					page: argv["page"],
					per_page: argv["per-page"],
					order_by: argv["order-by"],
					order_by_direction: argv["order-by-direction"],
					filters: argv["filters"],
					meta_info: argv["meta-info"],
					direction: argv["direction"],
					start_date: argv["start-date"],
					end_date: argv["end-date"],
					min_cost: argv["min-cost"],
					max_cost: argv["max-cost"],
					min_tokens_in: argv["min-tokens-in"],
					max_tokens_in: argv["max-tokens-in"],
					min_tokens_out: argv["min-tokens-out"],
					max_tokens_out: argv["max-tokens-out"],
					min_total_tokens: argv["min-total-tokens"],
					max_total_tokens: argv["max-total-tokens"],
					min_duration: argv["min-duration"],
					max_duration: argv["max-duration"],
					feedback: argv["feedback"],
					success: argv["success"],
					cached: argv["cached"],
					model: argv["model"],
					model_type: argv["model-type"],
					provider: argv["ai-gateway-provider"],
					request_content_type: argv["request-content-type"],
					response_content_type: argv["response-content-type"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway logs list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/gateways/${argv["gateway-id"] == null ? "<gateway-id>" : encodeURIComponent(String(argv["gateway-id"]))}/logs`,
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
