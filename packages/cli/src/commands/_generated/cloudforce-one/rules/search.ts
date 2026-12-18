import operation from "../../_operations/cloudforce-one/rules/search.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * search command
 * @generated from apis/overlays/cloudforce-one.ts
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
			"$0 cloudforce-one rules search\n\nSearch rules using hybrid, vector, keyword, or exact retrieval, backed by AI Search with a SQL fallback."
		)
		.option("namespace", {
			type: "string",
			description:
				"Selects namespaces. Repeat the parameter to select multiple namespaces (for example, namespace=foo&namespace=bar).",
		})
		.option("path", {
			type: "string",
			description:
				"Selects paths with exact-match semantics. Omit the parameter to return rules from all paths. Pass an empty string (path=) to return only rules with an empty or uncategorized path. Pass a value (for example, path=yara) to match that exact path. Repeat the parameter (for example, path=yara&path=expr) to OR-match multiple paths with SQL `IN (...)` semantics. The `recursive` flag affects only customer-account namespace selection.",
		})
		.option("recursive", {
			type: "string",
			description:
				"For customer accounts, true enables descendant matching for namespaces. Paths always use exact matching.",
			choices: ["true", "false"],
		})
		.option("search", { type: "string", description: "Search" })
		.option("is-public", {
			type: "string",
			description: "Limits rules to the specified public visibility.",
			choices: ["true", "false"],
		})
		.option("limit", {
			type: "number",
			description: "Limit",
			defaultDescription: "50",
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("offset", {
			type: "number",
			description: "Offset",
			defaultDescription: "0",
		})
		.coerce("offset", finiteNumber("--offset"))
		.option("query", {
			type: "string",
			description: "Natural-language or keyword search query.",
			demandOption: true,
		})
		.option("search-mode", {
			type: "string",
			description: "Retrieval strategy used for the query.",
			choices: ["exact", "hybrid", "vector", "keyword"],
			defaultDescription: '"hybrid"',
		})
		.option("language", {
			type: "string",
			description: "Limits results to the specified rule language.",
			choices: ["yara", "js"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "search",
	describe: "Search rules",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one rules search",
				classification: {
					safeFlags: [
						"recursive",
						"is-public",
						"search-mode",
						"language",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					namespace: argv["namespace"],
					path: argv["path"],
					recursive: argv["recursive"],
					search: argv["search"],
					is_public: argv["is-public"],
					limit: argv["limit"],
					offset: argv["offset"],
					query: argv["query"],
					mode: argv["search-mode"],
					language: argv["language"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one rules search",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/rules/search`,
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
