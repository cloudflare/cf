import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/r2.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseObjectArray,
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 r2 buckets locks replace <bucket-name>\n\nReplaces the lock rules for an R2 bucket. Enabled rules prevent matching objects from being overwritten or deleted for a duration, until a date, or indefinitely. Rules apply to existing and newly uploaded objects."
			)
			.positional("bucket-name", {
				type: "string",
				description: "Name of the bucket.",
				demandOption: true,
			}),
		{
			"cf-r2-jurisdiction": {
				type: "string",
				description:
					"Jurisdiction where objects in this bucket are guaranteed to be stored.",
				defaultDescription: '"default"',
			},
			rules: {
				type: "string",
				description:
					'The rules field. Provide as a JSON array of objects. Shape: [{"condition": {...}, "enabled": boolean, "id": string, "prefix"?: string}]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <bucket-name>",
	describe: "Set Bucket Lock Rules",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "r2 buckets locks replace",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["cf-r2-jurisdiction"] !== undefined)
					headers["cf-r2-jurisdiction"] = String(argv["cf-r2-jurisdiction"]);
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf r2 buckets locks replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/lock`,
								{
									body: bodyData,
									headers:
										Object.keys(headers).length > 0 ? headers : undefined,
								}
							),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `This replaces the R2 bucket's lock rules. Removing or shortening retention can allow objects to be overwritten or deleted.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/lock`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["rules"] !== undefined)
					setNestedValue(
						bodyData,
						["rules"],
						parseObjectArray(argv["rules"], "rules")
					);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf r2 buckets locks replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
						request: prepareApiRequest(
							client,
							"PUT",
							`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/lock`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This replaces the R2 bucket's lock rules. Removing or shortening retention can allow objects to be overwritten or deleted.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/lock`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
