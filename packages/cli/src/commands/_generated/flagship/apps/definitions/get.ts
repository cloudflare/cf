import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/flagship.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 flagship apps definitions get <app-id>\n\nReturns an app's evaluation-only flag definitions for SDKs that evaluate locally. Send the returned `ETag` in `If-None-Match` to avoid downloading unchanged definitions. After a stream notification, pass its version as `flagConfigEtag` to refetch even if `If-None-Match` matches."
			)
			.positional("app-id", {
				type: "string",
				description: "Flagship app ID returned when the app was created.",
				demandOption: true,
			}),
		{
			"flag-config-etag": {
				type: "string",
				description:
					"Configuration version from a `refetchEvaluation` SSE event; forces a fresh 200 response even if `If-None-Match` matches.",
			},
			"if-none-match": {
				type: "string",
				description: "Previously returned ETag, or `*`.",
			},
			"flagship-event-stream": {
				type: "string",
				description:
					"Set to `sse` to request a single-use ticketed configuration stream in `eventStreams`.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <app-id>",
	describe: "Get flag definitions",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "flagship apps definitions get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					flagConfigEtag: argv["flag-config-etag"],
				};

				const headers: Record<string, string> = {};
				if (argv["if-none-match"] !== undefined)
					headers["If-None-Match"] = String(argv["if-none-match"]);
				if (argv["flagship-event-stream"] !== undefined)
					headers["Flagship-Event-Stream"] = String(
						argv["flagship-event-stream"]
					);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf flagship apps definitions get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/flagship/apps/${argv["app-id"] == null ? "<app-id>" : encodeURIComponent(String(argv["app-id"]))}/definitions`,
						pathParams: { "app-id": String(argv["app-id"] ?? "") },
						query: queryParams,
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					requestApi<unknown>(
						client,
						"GET",
						`/accounts/${accountId}/flagship/apps/${encodeURIComponent(String(argv["app-id"]))}/definitions`,
						{
							query: queryParams,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
