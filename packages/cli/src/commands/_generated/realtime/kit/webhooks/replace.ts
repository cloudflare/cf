import operation from "../../../_operations/realtime/kit/webhooks/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/realtime.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 realtime kit webhooks replace <webhook-id>\n\nReplace all details for the given webhook ID."
			)
			.positional("webhook-id", {
				type: "string",
				description: "ID of the webhook",
				demandOption: true,
			}),
		{
			"app-id": {
				type: "string",
				description: "The app identifier tag.",
				demandOption: true,
			},
			enabled: {
				type: "boolean",
				description:
					"Set whether or not the webhook should be active when created",
				defaultDescription: "true",
			},
			events: {
				type: "string",
				array: true,
				description: "Events that this webhook will get triggered by",
			},
			name: { type: "string", description: "Name of the webhook" },
			url: {
				type: "string",
				description: "URL this webhook will send events to",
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
	command: "replace <webhook-id>",
	describe: "Replace a webhook",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit webhooks replace",
				classification: {
					safeFlags: ["enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["events"] === undefined) {
						throw new Error(
							"--events is required (or pass --body with this field set)."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Name of the webhook"
						);
					}
					if (argv["url"] === undefined) {
						argv["url"] = await promptForRequiredField(
							"url",
							"URL this webhook will send events to"
						);
					}
				};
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
							command: "cf realtime kit webhooks replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"app-id": String(argv["app-id"] ?? ""),
								"webhook-id": String(argv["webhook-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								app_id: argv["app-id"],
								webhook_id: argv["webhook-id"],
							}),
						});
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
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					events: argv["events"],
					name: argv["name"],
					url: argv["url"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf realtime kit webhooks replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"app-id": String(argv["app-id"] ?? ""),
							"webhook-id": String(argv["webhook-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							webhook_id: argv["webhook-id"],
						}),
					});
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
