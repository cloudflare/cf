import operation from "../../../_operations/cloudforce-one/threat-signals/indicators/list.js";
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
			"$0 cloudforce-one threat-signals indicators list\n\nLists indicators of compromise extracted from the account's Threat Signals articles."
		),
		{
			"feed-id": {
				type: "string",
				description:
					"Feed UUID filter. Omit to include indicators from every account feed.",
			},
			"article-id": {
				type: "string",
				description:
					"Article UUID filter. Omit to include indicators from every article.",
			},
			value: {
				type: "string",
				description:
					"Exact indicator value filter, for example `evil.example` or a full URL. Unlike `search`, it matches the whole value only.",
			},
			search: {
				type: "string",
				description:
					"NFC-normalized and trimmed, case-insensitive literal substring search of indicator values. Requires 3–500 Unicode code points; the upper code-point bound is described here because OpenAPI string length cannot precisely express it without imposing UTF-16 semantics.",
			},
			"per-page": {
				type: "number",
				description:
					"Number of indicators per cursor page, from 1 to 100. Defaults to 20.",
				defaultDescription: "20",
			},
			sort: {
				type: "string",
				description:
					"Sort by id. Use id for ascending or -id for descending order; defaults to id.",
				defaultDescription: '"id"',
			},
			"include-total": {
				type: "boolean",
				description:
					"When true on the first page, count matching indicators and return an exact total. Defaults to false; cursor pages do not recalculate totals.",
				defaultDescription: "false",
			},
			cursor: {
				type: "string",
				description:
					"Opaque cursor from the previous response's `pagination.cursor`. When provided, page size, ordering, and filters come from the cursor. Sending `per_page`, `sort`, `include_total`, `feed_id`, `article_id`, `value`, or `search` alongside it returns a 400 `CursorFilterConflictError`.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Threat Signals article indicators",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-signals indicators list",
				classification: {
					safeFlags: ["include-total", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					feed_id: argv["feed-id"],
					article_id: argv["article-id"],
					value: argv["value"],
					search: argv["search"],
					per_page: argv["per-page"],
					sort: argv["sort"],
					include_total: argv["include-total"],
					cursor: argv["cursor"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-signals indicators list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/threat-signals/indicators`,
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
