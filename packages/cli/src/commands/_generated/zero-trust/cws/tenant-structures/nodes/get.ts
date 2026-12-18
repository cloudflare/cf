import operation from "../../../../_operations/zero-trust/cws/tenant-structures/nodes/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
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
			"$0 zero-trust cws tenant-structures nodes get <node-id>\n\nReturns the tenant node with the specified ID."
		)
		.positional("node-id", {
			type: "string",
			description: "ID of the node to retrieve",
			demandOption: true,
		})
		.option("structure-id", {
			type: "string",
			description: "ID of the parent tenant structure",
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
	command: "get <node-id>",
	describe: "Get a tenant node by ID",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws tenant-structures nodes get",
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
							structure_id: argv["structure-id"],
							node_id: argv["node-id"],
						},
						{
							command: "cf zero-trust cws tenant-structures nodes get",
							path: "/accounts/{account_id}/cws/tenant-structures/{structure_id}/nodes/{node_id}",
							pathParams: { structure_id: "structure-id", node_id: "node-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						structure_id: argv["structure-id"],
						node_id: argv["node-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
