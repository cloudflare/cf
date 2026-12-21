import operation from "../../_operations/tags/suggestions/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/tags.ts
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
			"$0 tags suggestions list\n\nReturns account-wide autocomplete suggestions from committed tags: distinct tag keys (kind=key), or the distinct values of one exact, case-sensitive original tag key (kind=value&key=...). The query must contain at least two Unicode code points. Matching uses versioned Unicode simple folding without normalization; %, _, backslash and punctuation are literal characters, not operators. Results preserve full original strings and are ordered by match quality (exact, word-start, then other substring) with original-byte ties. The suggestions are backed by the asynchronously maintained tag catalogue and are eventually consistent with committed tags; no cross-page snapshot is promised."
		),
		{
			kind: {
				type: "string",
				description:
					"Selects key suggestions, or value suggestions scoped to the exact selected key.",
				choices: ["key", "value"],
				demandOption: true,
			},
			key: {
				type: "string",
				description:
					"Required for kind=value: the exact, case-sensitive original tag key whose\nvalues are suggested. Send key= to select the historic empty tag key.\nMust not be supplied for kind=key.",
			},
			query: {
				type: "string",
				description:
					"The query text to match. At least two Unicode code points, counted as\ndecoded code points. Case variants of matched text are preserved and\nreturned in full.",
				demandOption: true,
			},
			"per-page": {
				type: "number",
				description:
					"Number of suggestions per page. The page size is bound to the traversal cursor.",
				defaultDescription: "20",
			},
			cursor: {
				type: "string",
				description:
					"The result_info.cursor from the previous page. Send it with the same\nkind, key, q and per_page.",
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
	describe: "Get tag suggestions",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tags suggestions list",
				classification: {
					safeFlags: ["kind", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					kind: argv["kind"],
					key: argv["key"],
					q: argv["query"],
					per_page: argv["per-page"],
					cursor: argv["cursor"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf tags suggestions list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/tags/suggestions`,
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
