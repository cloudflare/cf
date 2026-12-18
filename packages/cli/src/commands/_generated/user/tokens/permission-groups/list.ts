import operation from "../../../_operations/user/tokens/permission-groups/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 user tokens permission-groups list\n\nFind all available permission groups for API Tokens."
		)
		.option("name", {
			type: "string",
			description:
				"Filter by the name of the permission group.\nThe value must be URL-encoded.",
		})
		.option("scope", {
			type: "string",
			description:
				"Filter by the scope of the permission group.\nThe value must be URL-encoded.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Token Permission Groups",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user tokens permission-groups list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					name: argv["name"],
					scope: argv["scope"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(operation, queryParams, {
						command: "cf user tokens permission-groups list",
						path: "/user/tokens/permission_groups",
						pathParams: {},
						query: true,
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
