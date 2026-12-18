import operation from "../../../_operations/user/load-balancers/preview/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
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
			"$0 user load-balancers preview get <preview-id>\n\nGet the result of a previous preview operation using the provided preview_id."
		)
		.positional("preview-id", {
			type: "string",
			description: "Preview ID",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <preview-id>",
	describe: "Preview Result",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user load-balancers preview get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ preview_id: argv["preview-id"] },
						{
							command: "cf user load-balancers preview get",
							path: "/user/load_balancers/preview/{preview_id}",
							pathParams: { preview_id: "preview-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { preview_id: argv["preview-id"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
