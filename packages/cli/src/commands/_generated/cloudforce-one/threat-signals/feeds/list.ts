import operation from "../../../_operations/cloudforce-one/threat-signals/feeds/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/cloudforce-one.ts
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
			"$0 cloudforce-one threat-signals feeds list\n\nLists the account's Threat Signals feed subscriptions."
		),
		{
			page: {
				type: "number",
				description: "1-based page number. Minimum 1; defaults to 1.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of feeds per page, from 1 to 100. Defaults to 20.",
				defaultDescription: "20",
			},
			limit: {
				type: "number",
				description:
					"Optional 1–100 alias for per_page. When provided, limit takes precedence.",
			},
			sort: {
				type: "string",
				description:
					"Sort by created_at, title, category (the category's display name), or url. Prefix the field with - for descending order; defaults to -created_at.",
				defaultDescription: '"-created_at"',
			},
			category: {
				type: "string",
				description:
					"Exact feed-category filter, up to 100 characters: a feed's `category_id` from the feed categories list, or the legacy free-form category of an older feed. Omit to include all categories.",
			},
			"source-type": {
				type: "string",
				description:
					"Filter by curated or custom feed source. Omit to include both source types.",
				choices: ["curated", "custom"],
			},
			enabled: {
				type: "boolean",
				description:
					"Filter by enabled state. Accepts true, false, 1, or 0; omit to include enabled and disabled feeds.",
			},
			status: {
				type: "string",
				description:
					"Exact stored polling-status filter, such as active or error. Omit to include every status.",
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
		.coerce("limit", finiteNumber("--limit"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Threat Signals feeds",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-signals feeds list",
				classification: {
					safeFlags: ["source-type", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					limit: argv["limit"],
					sort: argv["sort"],
					category: argv["category"],
					source_type: argv["source-type"],
					enabled: argv["enabled"],
					status: argv["status"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-signals feeds list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/threat-signals/feeds`,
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
