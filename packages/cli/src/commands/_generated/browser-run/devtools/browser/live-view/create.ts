import operation from "../../../../_operations/browser-run/devtools/browser/live-view/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/browser-run.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 browser-run devtools browser live-view create <session-id>\n\nGenerates time-limited URLs to view a remote browser session. Set `guardrails: { mode: 'readonly' }` to create a view-only link."
			)
			.positional("session-id", {
				type: "string",
				description: "Browser session ID",
				demandOption: true,
			}),
		{
			"expires-in-ms": {
				type: "number",
				description:
					"How long the live view URLs remain valid, in milliseconds. Default: 5 minutes. Max: 60 minutes.",
				defaultDescription: "300000",
			},
			"guardrails-mode": {
				type: "string",
				description: "The guardrails.mode field",
				choices: ["readonly"],
			},
			"view-mode": {
				type: "string",
				description:
					"UI mode: 'devtools' (Chrome DevTools), 'tab' (single tab view), 'full' (multi-tab browser)",
				choices: ["devtools", "tab", "full"],
				defaultDescription: '"devtools"',
			},
			"target-id": {
				type: "string",
				description:
					"Target ID (page) to connect to. If omitted, auto-resolves to the first active page.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	).coerce("expires-in-ms", finiteNumber("--expires-in-ms"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <session-id>",
	describe: "Mint live view URLs for a browser session",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run devtools browser live-view create",
				classification: {
					safeFlags: ["guardrails-mode", "view-mode", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf browser-run devtools browser live-view create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "session-id": String(argv["session-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								session_id: argv["session-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							session_id: argv["session-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					expiresInMs: argv["expires-in-ms"],
					guardrails: {
						mode: argv["guardrails-mode"],
					},
					mode: argv["view-mode"],
					targetId: argv["target-id"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf browser-run devtools browser live-view create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "session-id": String(argv["session-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							session_id: argv["session-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						session_id: argv["session-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
