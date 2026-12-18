import operation from "../../../_operations/zero-trust/access/custom-pages/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust access custom-pages update <custom-page-id>\n\nUpdate a custom page"
		)
		.positional("custom-page-id", {
			type: "string",
			description: "UUID.",
			demandOption: true,
		})
		.option("app-count", {
			type: "number",
			description: "Number of apps the custom page is assigned to.",
		})
		.coerce("app-count", finiteNumber("--app-count"))
		.option("contract-version", {
			type: "number",
			description:
				"Contract version of the page's Liquid template. Present (>= 1) marks a sanitized template; absent or 0 marks a legacy page served verbatim.",
		})
		.coerce("contract-version", finiteNumber("--contract-version"))
		.option("created-at", {
			type: "string",
			description: "The created_at field",
		})
		.option("custom-html", { type: "string", description: "Custom page HTML." })
		.option("name", { type: "string", description: "Custom page name." })
		.option("type", {
			type: "string",
			description: "Custom page type.",
			choices: ["identity_denied", "forbidden", "login", "interstitial"],
		})
		.option("uid", { type: "string", description: "UUID." })
		.option("updated-at", {
			type: "string",
			description: "The updated_at field",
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
	command: "update <custom-page-id>",
	describe: "Update a custom page",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access custom-pages update",
				classification: {
					safeFlags: ["type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["custom-html"] === undefined) {
						argv["custom-html"] = await promptForRequiredField(
							"custom-html",
							"Custom page HTML."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Custom page name."
						);
					}
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredEnumField(
							"type",
							"Custom page type.",
							["identity_denied", "forbidden", "login", "interstitial"] as const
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								custom_page_id: argv["custom-page-id"],
							},
							{
								command: "cf zero-trust access custom-pages update",
								path: "/accounts/{account_id}/access/custom_pages/{custom_page_id}",
								pathParams: { custom_page_id: "custom-page-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							custom_page_id: argv["custom-page-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					app_count: argv["app-count"],
					contract_version: argv["contract-version"],
					created_at: argv["created-at"],
					custom_html: argv["custom-html"],
					name: argv["name"],
					type: argv["type"],
					uid: argv["uid"],
					updated_at: argv["updated-at"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							custom_page_id: argv["custom-page-id"],
						},
						{
							command: "cf zero-trust access custom-pages update",
							path: "/accounts/{account_id}/access/custom_pages/{custom_page_id}",
							pathParams: { custom_page_id: "custom-page-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						custom_page_id: argv["custom-page-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
