import operation from "../_operations/basin-catalog/enable.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * enable command
 * @generated from apis/overlays/basin-catalog.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 basin-catalog enable <bucket-name>\n\nEnable an R2 bucket as an Apache Iceberg catalog. This operation creates the necessary catalog infrastructure and activates the bucket for storing Iceberg metadata and data files."
			)
			.positional("bucket-name", {
				type: "string",
				description: "Specifies the R2 bucket name to enable as catalog.",
				demandOption: true,
			}),
		{
			"credential-token": {
				type: "string",
				description: "Provides the Cloudflare API token for accessing R2.",
			},
			jurisdiction: {
				type: "string",
				description:
					"Specifies the data-locality jurisdiction of the catalog. The first enable sets it, and it cannot change. Must match the jurisdiction of the R2 bucket.",
				choices: ["default", "fedramp"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Contains the optional request to enable a catalog. Send an empty body to keep the defaults. Omitting `jurisdiction` means `default`. A `fedramp` catalog requires an account enabled for FedRAMP and, on first enable, a `credential`. If you include `credential`, the service checks that the token can access the bucket, then stores it as the catalog's maintenance credential, like the store credentials operation. ",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "enable <bucket-name>",
	describe: "Enable R2 bucket as a catalog",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "basin-catalog enable",
				classification: {
					safeFlags: ["jurisdiction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							command: "cf basin-catalog enable",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								bucket_name: argv["bucket-name"],
							}),
							sensitiveBodyPaths: [["credential", "token"]],
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					credential: {
						token: argv["credential-token"],
					},
					jurisdiction: argv["jurisdiction"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf basin-catalog enable",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							bucket_name: argv["bucket-name"],
						}),
						sensitiveBodyPaths: [["credential", "token"]],
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						bucket_name: argv["bucket-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
