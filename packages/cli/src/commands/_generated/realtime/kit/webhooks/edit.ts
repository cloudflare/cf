import operation from "../../../_operations/realtime/kit/webhooks/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/realtime.ts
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
			"$0 realtime kit webhooks edit <webhook-id>\n\nEdits the webhook details for the given webhook ID."
		)
		.positional("webhook-id", {
			type: "string",
			description: "ID of the webhook",
			demandOption: true,
		})
		.option("app-id", {
			type: "string",
			description: "The app identifier tag.",
			demandOption: true,
		})
		.option("enabled", {
			type: "boolean",
			description: "Omit to keep the current value.",
		})
		.option("events", {
			type: "string",
			array: true,
			description: "Events that the webhook will get triggered by",
		})
		.option("name", { type: "string", description: "Name of the webhook" })
		.option("url", {
			type: "string",
			description: "URL the webhook will send events to",
		})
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
	command: "edit <webhook-id>",
	describe: "Edit a webhook",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit webhooks edit",
				classification: {
					safeFlags: ["enabled", "dry-run"],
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
								app_id: argv["app-id"],
								webhook_id: argv["webhook-id"],
							},
							{
								command: "cf realtime kit webhooks edit",
								path: "/accounts/{account_id}/realtime/kit/{app_id}/webhooks/{webhook_id}",
								pathParams: { app_id: "app-id", webhook_id: "webhook-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							webhook_id: argv["webhook-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					events: argv["events"],
					name: argv["name"],
					url: argv["url"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							webhook_id: argv["webhook-id"],
						},
						{
							command: "cf realtime kit webhooks edit",
							path: "/accounts/{account_id}/realtime/kit/{app_id}/webhooks/{webhook_id}",
							pathParams: { app_id: "app-id", webhook_id: "webhook-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						app_id: argv["app-id"],
						webhook_id: argv["webhook-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
