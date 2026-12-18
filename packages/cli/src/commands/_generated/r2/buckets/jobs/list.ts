import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/r2.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 r2 buckets jobs list\n\nLists background jobs for an R2 bucket, including prefix-delete (and bucket-emptying) jobs and storage-class migration jobs. Jobs of every type are returned unless `jobType` is provided."
		)
		.option("bucket-name", {
			type: "string",
			description: "Name of the bucket.",
			demandOption: true,
		})
		.option("job-type", {
			type: "string",
			description: "Restricts results to jobs of the specified type.",
			choices: ["prefixDelete", "storageClassMigration"],
		})
		.option("status", {
			type: "string",
			description:
				"Restricts results to jobs with the specified status. `jobType` is required when this parameter is provided.",
			choices: ["ENQUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"],
		})
		.option("max-keys", {
			type: "number",
			description: "Maximum number of jobs to return.",
		})
		.coerce("max-keys", finiteNumber("--max-keys"))
		.option("continuation-token", {
			type: "string",
			description:
				"Pagination token received as `nextContinuationToken` in the previous response.",
		})
		.option("cf-r2-jurisdiction", {
			type: "string",
			description:
				"Jurisdiction where objects in this bucket are guaranteed to be stored.",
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
	describe: "List Bucket Jobs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "r2 buckets jobs list",
				classification: {
					safeFlags: ["job-type", "status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					jobType: argv["job-type"],
					status: argv["status"],
					maxKeys: argv["max-keys"],
					continuationToken: argv["continuation-token"],
				};

				const headers: Record<string, string> = {};
				if (argv["cf-r2-jurisdiction"] !== undefined)
					headers["cf-r2-jurisdiction"] = String(argv["cf-r2-jurisdiction"]);
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await previewApiRequest(
						client,
						"GET",
						`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/jobs`,
						{
							query: queryParams,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						},
						{
							command: "cf r2 buckets jobs list",
							path: "/accounts/{account_id}/r2/buckets/{bucket_name}/jobs",
							pathParams: { bucket_name: "bucket-name" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					requestApi<unknown>(
						client,
						"GET",
						`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/jobs`,
						{
							query: queryParams,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
