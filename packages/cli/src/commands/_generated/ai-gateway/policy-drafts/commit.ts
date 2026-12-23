import operation from "../../_operations/ai-gateway/policy-drafts/commit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * commit command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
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
				"$0 ai-gateway policy-drafts commit <gateway-id>\n\nMakes drafts live, oldest first: the drafts in `ids`, or every draft on the gateway, including drafts saved in the dashboard, when `ids` is left out. A draft that fails stays a draft and is listed in `failed`; the rest still commit. Committed changes apply to requests within 15 minutes. Refuses, committing nothing, when the gateway would have more than 100 policies."
			)
			.positional("gateway-id", {
				type: "string",
				description: "The gateway ID.",
				demandOption: true,
			}),
		{
			ids: {
				type: "string",
				array: true,
				description: "The drafts to commit. Leave out to commit every draft.",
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "commit <gateway-id>",
	describe: "Commit policy drafts",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway policy-drafts commit",
				classification: {
					safeFlags: ["dry-run"],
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
							command: "cf ai-gateway policy-drafts commit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								gateway_id: argv["gateway-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					ids: argv["ids"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-gateway policy-drafts commit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
