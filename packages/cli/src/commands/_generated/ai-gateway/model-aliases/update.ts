import operation from "../../_operations/ai-gateway/model-aliases/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-gateway model-aliases update <id>\n\nReplaces a model alias. Omitting `routing` clears any previously stored routing options."
		)
		.positional("id", {
			type: "string",
			description: "ID",
			demandOption: true,
		})
		.option("gateway-id", {
			type: "string",
			description: "Gateway ID",
			demandOption: true,
		})
		.option("models", {
			type: "string",
			description:
				'The models field. Provide as a JSON array of objects. Shape: [{"model": string, "providers"?: [string]}]. ? marks optional keys.',
		})
		.option("name", { type: "string", description: "The name field" })
		.option("routing-algorithm", {
			type: "string",
			description: "The routing.algorithm field",
			choices: ["preferred", "smart"],
		})
		.option("routing-mode", {
			type: "string",
			description: "The routing.mode field",
			choices: ["cost", "best"],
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
	command: "update <id>",
	describe: "Update a model alias",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway model-aliases update",
				classification: {
					safeFlags: ["routing-algorithm", "routing-mode", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["models"] === undefined) {
						throw new Error(
							"--models is required (or pass --body with this field set)."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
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
								gateway_id: argv["gateway-id"],
								id: argv["id"],
							},
							{
								command: "cf ai-gateway model-aliases update",
								path: "/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/model_aliases/{id}",
								pathParams: { gateway_id: "gateway-id", id: "id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					models: parseObjectArray(argv["models"], "models"),
					name: argv["name"],
					routing: {
						algorithm: argv["routing-algorithm"],
						mode: argv["routing-mode"],
					},
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							id: argv["id"],
						},
						{
							command: "cf ai-gateway model-aliases update",
							path: "/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/model_aliases/{id}",
							pathParams: { gateway_id: "gateway-id", id: "id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
