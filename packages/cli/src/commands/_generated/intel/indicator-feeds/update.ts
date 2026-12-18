import operation from "../../_operations/intel/indicator-feeds/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/intel.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 intel indicator-feeds update <feed-id>\n\nRevises details for a specific custom threat indicator feed."
		)
		.positional("feed-id", {
			type: "string",
			description: "Indicator feed ID",
			demandOption: true,
		})
		.option("description", {
			type: "string",
			description: "The new description of the feed",
		})
		.option("is-attributable", {
			type: "boolean",
			description: "The new is_attributable value of the feed",
		})
		.option("is-downloadable", {
			type: "boolean",
			description: "The new is_downloadable value of the feed",
		})
		.option("is-public", {
			type: "boolean",
			description: "The new is_public value of the feed",
		})
		.option("name", { type: "string", description: "The new name of the feed" })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <feed-id>",
	describe: "Update indicator feed metadata",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "intel indicator-feeds update",
				classification: {
					safeFlags: [
						"is-attributable",
						"is-downloadable",
						"is-public",
						"dry-run",
					],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								feed_id: argv["feed-id"],
							},
							{
								command: "cf intel indicator-feeds update",
								path: "/accounts/{account_id}/intel/indicator-feeds/{feed_id}",
								pathParams: { feed_id: "feed-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							feed_id: argv["feed-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
					is_attributable: argv["is-attributable"],
					is_downloadable: argv["is-downloadable"],
					is_public: argv["is-public"],
					name: argv["name"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId, feed_id: argv["feed-id"] },
						{
							command: "cf intel indicator-feeds update",
							path: "/accounts/{account_id}/intel/indicator-feeds/{feed_id}",
							pathParams: { feed_id: "feed-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						feed_id: argv["feed-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
