import operation from "../_operations/ai/websearch.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * websearch command
 * @generated from apis/overlays/ai.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai websearch\n\nRun a web search through a configured AI Gateway."
		)
		.option("byok-alias", {
			type: "string",
			description: "The byokAlias field",
		})
		.option("limit", { type: "number", description: "The limit field" })
		.coerce("limit", finiteNumber("--limit"))
		.option("options-gateway-id", {
			type: "string",
			description: "The options.gateway.id field",
		})
		.option("provider", { type: "string", description: "The provider field" })
		.option("query", { type: "string", description: "The query field" })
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
	command: "websearch",
	describe: "Search the web through AI Gateway",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai websearch",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["options-gateway-id"] === undefined) {
						argv["options-gateway-id"] = await promptForRequiredField(
							"options-gateway-id",
							"The options.gateway.id field"
						);
					}
					if (argv["query"] === undefined) {
						argv["query"] = await promptForRequiredField(
							"query",
							"The query field"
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
							{ body: bodyData, account_id: accountId },
							{
								command: "cf ai websearch",
								path: "/accounts/{account_id}/ai/websearch",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					byokAlias: argv["byok-alias"],
					limit: argv["limit"],
					options: {
						gateway: {
							id: argv["options-gateway-id"],
						},
					},
					provider: argv["provider"],
					query: argv["query"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf ai websearch",
							path: "/accounts/{account_id}/ai/websearch",
							pathParams: {},
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
