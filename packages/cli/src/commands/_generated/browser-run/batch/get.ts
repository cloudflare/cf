import operation from "../../_operations/browser-run/batch/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/browser-run.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 browser-run batch get <job-id>\n\nReturns the status and paginated records of a batch job."
			)
			.positional("job-id", {
				type: "string",
				description: "Batch job ID.",
				demandOption: true,
			}),
		{
			status: {
				type: "string",
				description: "Filter records by entry status.",
				choices: [
					"queued",
					"errored",
					"completed",
					"disallowed",
					"skipped",
					"cancelled",
				],
			},
			cursor: {
				type: "string",
				description: "Opaque pagination cursor returned by the previous page.",
			},
			limit: {
				type: "number",
				description: "Maximum records per page (1 to 100).",
				defaultDescription: "50",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("limit", finiteNumber("--limit"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <job-id>",
	describe: "Get batch job result.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run batch get",
				classification: {
					safeFlags: ["status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					cursor: argv["cursor"],
					limit: argv["limit"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf browser-run batch get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "job-id": String(argv["job-id"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							job_id: argv["job-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						job_id: argv["job-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
