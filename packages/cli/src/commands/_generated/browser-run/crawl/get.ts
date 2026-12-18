import operation from "../../_operations/browser-run/crawl/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/browser-run.ts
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
			"$0 browser-run crawl get <job-id>\n\nReturns the result of a crawl job."
		)
		.positional("job-id", {
			type: "string",
			description: "Crawl job ID.",
			demandOption: true,
		})
		.option("cache-ttl", {
			type: "number",
			description: "Cache TTL default is 5s. Set to 0 to disable.",
		})
		.coerce("cache-ttl", finiteNumber("--cache-ttl"))
		.option("status", {
			type: "string",
			description: "Filter by URL status.",
			choices: [
				"queued",
				"errored",
				"completed",
				"disallowed",
				"skipped",
				"cancelled",
			],
		})
		.option("cursor", { type: "number", description: "Cursor for pagination." })
		.coerce("cursor", finiteNumber("--cursor"))
		.option("limit", { type: "number", description: "Limit for pagination." })
		.coerce("limit", finiteNumber("--limit"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <job-id>",
	describe: "Get crawl result.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run crawl get",
				classification: {
					safeFlags: ["status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					cacheTTL: argv["cache-ttl"],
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
					await client.preview(
						operation,
						{ account_id: accountId, job_id: argv["job-id"], ...queryParams },
						{
							command: "cf browser-run crawl get",
							path: "/accounts/{account_id}/browser-rendering/crawl/{job_id}",
							pathParams: { job_id: "job-id" },
							query: true,
						}
					);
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
