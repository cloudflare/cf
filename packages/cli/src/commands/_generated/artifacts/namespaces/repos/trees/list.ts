import operation from "../../../../_operations/artifacts/namespaces/repos/trees/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/artifacts.ts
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
			"$0 artifacts namespaces repos trees list\n\nReturns decoded entries for a tree resolved by optional ref (defaults to HEAD) and optional directory path. Supports recursive expansion (`?recursive=true`) and cursor pagination (capped at 1000 entries per page, depth 64)."
		),
		{
			namespace: {
				type: "string",
				description: "Artifacts namespace name.",
				demandOption: true,
			},
			name: {
				type: "string",
				description: "Repository name.",
				demandOption: true,
			},
			ref: {
				type: "string",
				description: "Git ref, branch, tag, or commit hash. Defaults to HEAD.",
			},
			path: {
				type: "string",
				description: "Optional directory path relative to the repository root.",
			},
			recursive: {
				type: "string",
				description:
					"When true, recursively expands subdirectories up to max_depth.",
				choices: ["true", "false", "1", "0"],
			},
			limit: {
				type: "number",
				description:
					"Maximum number of entries returned per page (1–1000, default 1000).",
				defaultDescription: "1000",
			},
			"max-depth": {
				type: "number",
				description:
					"Maximum directory depth when recursive=true (1–64, default 64).",
				defaultDescription: "64",
			},
			cursor: {
				type: "string",
				description:
					"Opaque cursor from the previous page’s `result_info.cursor`. Repeat the original `ref`, `path`, `recursive`, and `max_depth` or the request returns 400. An omitted ref and `HEAD` are equivalent. Pagination stays on the original tree snapshot even if the branch moves.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("limit", finiteNumber("--limit"))
		.coerce("max-depth", finiteNumber("--max-depth"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List a Git tree by ref and path",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "artifacts namespaces repos trees list",
				classification: {
					safeFlags: ["recursive", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					ref: argv["ref"],
					path: argv["path"],
					recursive: argv["recursive"],
					limit: argv["limit"],
					max_depth: argv["max-depth"],
					cursor: argv["cursor"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf artifacts namespaces repos trees list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/artifacts/namespaces/${argv["namespace"] == null ? "<namespace>" : encodeURIComponent(String(argv["namespace"]))}/repos/${argv["name"] == null ? "<name>" : encodeURIComponent(String(argv["name"]))}/tree`,
						pathParams: {
							namespace: String(argv["namespace"] ?? ""),
							name: String(argv["name"] ?? ""),
						},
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
						namespace: argv["namespace"],
						name: argv["name"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
