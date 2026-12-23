import operation from "../../../../_operations/ai-gateway/models/workers-ai/schemas/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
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
				"$0 ai-gateway models workers-ai schemas get <name>\n\nGets the input and output JSON Schemas for a published Workers AI model whose ID has the form @cf/author/name. Returns 404 when the model has no published schema, such as a catalog-only Workers AI listing without an imported schema."
			)
			.positional("name", {
				type: "string",
				description:
					"The last part of a Workers AI model ID. For @cf/aisingapore/gemma-sea-lion-v4-27b-it, use gemma-sea-lion-v4-27b-it.",
				demandOption: true,
			}),
		{
			author: {
				type: "string",
				description:
					"The middle part of a Workers AI model ID. For @cf/aisingapore/gemma-sea-lion-v4-27b-it, use aisingapore.",
				demandOption: true,
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <name>",
	describe: "Get a Workers AI model schema for an account",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway models workers-ai schemas get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-gateway models workers-ai schemas get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							author: String(argv["author"] ?? ""),
							name: String(argv["name"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							author: argv["author"],
							name: argv["name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						author: argv["author"],
						name: argv["name"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
