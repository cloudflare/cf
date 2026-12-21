import operation from "../../../_operations/ai-gateway/catalog/models/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ai-gateway catalog models get <name>\n\nGets one published model whose ID has the form author/name, such as google/gemini-2.5-flash, including its examples and its input/output schema when available."
			)
			.positional("name", {
				type: "string",
				description:
					"The part of the model ID after the slash. For google/gemini-2.5-flash, use gemini-2.5-flash.",
				demandOption: true,
			}),
		{
			author: {
				type: "string",
				description:
					"The part of the model ID before the slash. For google/gemini-2.5-flash, use google.",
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
	describe: "Get a public model",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway catalog models get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-gateway catalog models get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/ai/catalog/models/${argv["author"] == null ? "<author>" : encodeURIComponent(String(argv["author"]))}/${argv["name"] == null ? "<name>" : encodeURIComponent(String(argv["name"]))}`,
						pathParams: {
							author: String(argv["author"] ?? ""),
							name: String(argv["name"] ?? ""),
						},
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { author: argv["author"], name: argv["name"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
