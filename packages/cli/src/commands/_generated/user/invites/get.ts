import operation from "../../_operations/user/invites/get.js";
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
			"$0 user invites get <invite-id>\n\nGets the details of an invitation."
		)
		.positional("invite-id", {
			type: "string",
			description: "Invite identifier tag.",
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
	command: "get <invite-id>",
	describe: "Invitation Details",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user invites get",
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
						{ invite_id: argv["invite-id"] },
						{
							command: "cf user invites get",
							path: "/user/invites/{invite_id}",
							pathParams: { invite_id: "invite-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { invite_id: argv["invite-id"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
