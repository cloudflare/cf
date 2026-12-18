import operation from "../../../../_operations/browser-run/devtools/browser/targets/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/browser-run.ts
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
			"$0 browser-run devtools browser targets list\n\nReturns a list of all debuggable targets including tabs, pages, service workers, and other browser contexts."
		)
		.option("session-id", {
			type: "string",
			description: "Browser session ID.",
			demandOption: true,
		})
		.option("live-view-url-expires-in-ms", {
			type: "number",
			description:
				"How long the live view URLs remain valid, in milliseconds (max 60 minutes)",
		})
		.coerce(
			"live-view-url-expires-in-ms",
			finiteNumber("--live-view-url-expires-in-ms")
		)
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List targets.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run devtools browser targets list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					liveViewUrlExpiresInMs: argv["live-view-url-expires-in-ms"],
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
							session_id: argv["session-id"],
							...queryParams,
						},
						{
							command: "cf browser-run devtools browser targets list",
							path: "/accounts/{account_id}/browser-rendering/devtools/browser/{session_id}/json/list",
							pathParams: { session_id: "session-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						session_id: argv["session-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
