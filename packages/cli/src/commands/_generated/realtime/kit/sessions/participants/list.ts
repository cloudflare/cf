import operation from "../../../../_operations/realtime/kit/sessions/participants/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/realtime.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 realtime kit sessions participants list\n\nReturns a list of participants for the given session ID."
		)
		.option("app-id", {
			type: "string",
			description: "The app identifier tag.",
			demandOption: true,
		})
		.option("session-id", {
			type: "string",
			description: "ID of the session",
			demandOption: true,
		})
		.option("search", {
			type: "string",
			description:
				"The search query string. You can search using participant ID, custom participant ID, or display name.",
		})
		.option("page-no", {
			type: "number",
			description:
				"The page number from which you want your page search results to be displayed.",
		})
		.coerce("page-no", finiteNumber("--page-no"))
		.option("per-page", {
			type: "number",
			description: "Number of results per page.",
		})
		.coerce("per-page", finiteNumber("--per-page"))
		.option("sort-order", {
			type: "string",
			description: "Sort order",
			choices: ["ASC", "DESC"],
		})
		.option("sort-by", {
			type: "string",
			description: "Sort by",
			choices: ["joinedAt", "duration"],
		})
		.option("include-peer-events", {
			type: "boolean",
			description:
				"if true, response includes all the peer events of participants.",
		})
		.option("view", {
			type: "string",
			description:
				"In breakout room sessions, the view parameter can be set to `raw` for session specific duration for participants or `consolidated` to accumulate breakout room durations.",
			choices: ["raw", "consolidated"],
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
	describe: "Fetch participants list of a session",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit sessions participants list",
				classification: {
					safeFlags: [
						"sort-order",
						"sort-by",
						"include-peer-events",
						"view",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					search: argv["search"],
					page_no: argv["page-no"],
					per_page: argv["per-page"],
					sort_order: argv["sort-order"],
					sort_by: argv["sort-by"],
					include_peer_events: argv["include-peer-events"],
					view: argv["view"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							app_id: argv["app-id"],
							session_id: argv["session-id"],
							...queryParams,
						},
						{
							command: "cf realtime kit sessions participants list",
							path: "/accounts/{account_id}/realtime/kit/{app_id}/sessions/{session_id}/participants",
							pathParams: { app_id: "app-id", session_id: "session-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						app_id: argv["app-id"],
						session_id: argv["session-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
