import operation from "../../_operations/images/import/logs.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * logs command
 * @generated from apis/overlays/images.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 images import logs <migration-id>\n\nList log entries for a CF Images import."
		)
		.positional("migration-id", {
			type: "string",
			description: "Sourcing kit resource identifier.",
			demandOption: true,
		})
		.option("offset", {
			type: "number",
			description: "Number of items to skip before returning results.",
		})
		.coerce("offset", finiteNumber("--offset"))
		.option("limit", {
			type: "number",
			description: "Maximum number of items to return.",
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "logs <migration-id>",
	describe: "List migration logs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "images import logs",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					offset: argv["offset"],
					limit: argv["limit"],
				};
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
							migration_id: argv["migration-id"],
							...queryParams,
						},
						{
							command: "cf images import logs",
							path: "/accounts/{account_id}/images/v2/sourcingkit/migrations/{migration_id}/logs",
							pathParams: { migration_id: "migration-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						migration_id: argv["migration-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
