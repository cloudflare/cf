import operation from "../../_operations/ai-gateway/models/list.js";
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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-gateway models list\n\nLists public models. Prices may reflect this account's catalog discounts. Examples are omitted unless examples=true is supplied."
		)
		.option("search", {
			type: "string",
			description:
				"Text to find in model IDs, names, and descriptions. The value can be at most 48 bytes in UTF-8, and each %, _, or ! counts as 2 bytes.",
		})
		.option("author", {
			type: "string",
			description:
				"Returns only models from this author. For an author/name ID, the author is the part before the slash, such as google. For a @cf/author/name ID, it is the middle part, such as aisingapore for @cf/aisingapore/gemma-sea-lion-v4-27b-it.",
		})
		.option("modality", {
			type: "string",
			description:
				"Returns only models with this modality. Do not combine with task.",
		})
		.option("task", {
			type: "string",
			description:
				"Legacy name for the modality filter. Use modality instead. Do not combine with modality.",
			deprecated: true,
		})
		.option("provider-id", {
			type: "string",
			description: "Returns only models with this catalog provider ID.",
		})
		.option("tags", {
			type: "string",
			description:
				"Comma-separated tags. Returns only models that have every tag. Send at most 20 tags. Tags longer than 64 characters are ignored.",
		})
		.option("order-by", {
			type: "string",
			description: "Field to sort the results by.",
			choices: ["name", "created_at"],
		})
		.option("order-by-direction", {
			type: "string",
			description: "Sort direction for order_by.",
			choices: ["asc", "desc"],
		})
		.option("page", {
			type: "number",
			description: "Page number to return, starting at 1.",
		})
		.coerce("page", finiteNumber("--page"))
		.option("per-page", {
			type: "number",
			description: "Number of models on each page.",
		})
		.coerce("per-page", finiteNumber("--per-page"))
		.option("examples", {
			type: "boolean",
			description:
				"Include examples on list results. Detail always includes examples.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List models for an account",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway models list",
				classification: {
					safeFlags: ["order-by", "order-by-direction", "examples", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					search: argv["search"],
					author: argv["author"],
					modality: argv["modality"],
					task: argv["task"],
					provider_id: argv["provider-id"],
					tags: argv["tags"],
					order_by: argv["order-by"],
					order_by_direction: argv["order-by-direction"],
					page: argv["page"],
					per_page: argv["per-page"],
					examples: argv["examples"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway models list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai/models`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
