import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/ai-search.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-search tokens update <token-id>\n\nReplace a stored AI Search credential and invalidate cached credentials for instances that use it."
		)
		.positional("token-id", {
			type: "string",
			description: "Stored credential record ID.",
			demandOption: true,
		})
		.option("api-token-id", {
			type: "string",
			description: "Cloudflare API token ID.",
		})
		.option("api-token", {
			type: "string",
			description: "Cloudflare API token value.",
		})
		.option("legacy", {
			type: "boolean",
			description: "Whether the credential uses the legacy API key format.",
		})
		.option("name", {
			type: "string",
			description: "Human-readable name for the credential.",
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
	command: "update <token-id>",
	describe: "Update a token",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-search tokens update",
				classification: {
					safeFlags: ["legacy", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["api-token-id"] === undefined) {
						argv["api-token-id"] = await promptForRequiredField(
							"api-token-id",
							"Cloudflare API token ID."
						);
					}
					if (argv["api-token"] === undefined) {
						argv["api-token"] = await promptForRequiredField(
							"api-token",
							"Cloudflare API token value.",
							{ kind: "secret" }
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Human-readable name for the credential."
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
						await previewApiRequest(
							client,
							"PUT",
							`/accounts/${accountId}/ai-search/tokens/${encodeURIComponent(String(argv["token-id"]))}`,
							{ body: bodyData },
							{
								command: "cf ai-search tokens update",
								path: "/accounts/{account_id}/ai-search/tokens/{id}",
								pathParams: { id: "token-id" },
								sensitiveBodyPaths: [["cf_api_key"]],
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/ai-search/tokens/${encodeURIComponent(String(argv["token-id"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["api-token-id"] !== undefined)
					setNestedValue(bodyData, ["cf_api_id"], argv["api-token-id"]);
				if (argv["api-token"] !== undefined)
					setNestedValue(bodyData, ["cf_api_key"], argv["api-token"]);
				if (argv["legacy"] !== undefined)
					setNestedValue(bodyData, ["legacy"], argv["legacy"]);
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				if (argv.dryRun) {
					await previewApiRequest(
						client,
						"PUT",
						`/accounts/${accountId}/ai-search/tokens/${encodeURIComponent(String(argv["token-id"]))}`,
						{ body: bodyData },
						{
							command: "cf ai-search tokens update",
							path: "/accounts/{account_id}/ai-search/tokens/{id}",
							pathParams: { id: "token-id" },
							sensitiveBodyPaths: [["cf_api_key"]],
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/ai-search/tokens/${encodeURIComponent(String(argv["token-id"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
