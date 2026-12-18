import operation from "../../_operations/resource-sharing/resources/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/resource-sharing.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 resource-sharing resources get <share-resource-id>\n\nGet share resource by ID."
		)
		.positional("share-resource-id", {
			type: "string",
			description: "Share Resource identifier.",
			demandOption: true,
		})
		.option("share-id", {
			type: "string",
			description: "Share identifier tag.",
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
	command: "get <share-resource-id>",
	describe: "Get share resource by ID",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "resource-sharing resources get",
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
					await client.preview(
						operation,
						{
							account_id: accountId,
							share_id: argv["share-id"],
							share_resource_id: argv["share-resource-id"],
						},
						{
							command: "cf resource-sharing resources get",
							path: "/accounts/{account_id}/shares/{share_id}/resources/{share_resource_id}",
							pathParams: {
								share_id: "share-id",
								share_resource_id: "share-resource-id",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						share_id: argv["share-id"],
						share_resource_id: argv["share-resource-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
