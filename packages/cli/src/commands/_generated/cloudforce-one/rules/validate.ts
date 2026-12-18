import operation from "../../_operations/cloudforce-one/rules/validate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * validate command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one rules validate\n\nValidates rule syntax, name uniqueness, namespace, and metadata."
		)
		.option("content", { type: "string", description: "The content field" })
		.option("exclude-rule-id", {
			type: "string",
			description: "The excludeRuleId field",
		})
		.option("name", { type: "string", description: "The name field" })
		.option("namespaces", {
			type: "string",
			array: true,
			description: "The namespaces field",
		})
		.option("path", { type: "string", description: "The path field" })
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
	command: "validate",
	describe: "Validate rule with context",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one rules validate",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["content"] === undefined) {
						argv["content"] = await promptForRequiredField(
							"content",
							"The content field"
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
							{ body: bodyData, account_id: accountId },
							{
								command: "cf cloudforce-one rules validate",
								path: "/accounts/{account_id}/cloudforce-one/rules/validate",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Validating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Validated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					content: argv["content"],
					excludeRuleId: argv["exclude-rule-id"],
					name: argv["name"],
					namespaces: argv["namespaces"],
					path: argv["path"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf cloudforce-one rules validate",
							path: "/accounts/{account_id}/cloudforce-one/rules/validate",
							pathParams: {},
						}
					);
					return;
				}
				const result = await withProgress(`Validating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Validated` });
			}
		),
};

export default command;
