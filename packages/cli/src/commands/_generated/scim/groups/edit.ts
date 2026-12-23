import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/scim.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 scim groups edit <group-id>\n\nPartially updates a SCIM Group via PATCH operations (RFC 7644 Section 3.5.2). Supports add, remove, and replace operations on `members`, `displayName`, and `externalId`. For system groups (prefixed `cloudflare-v1-`), only member management operations are supported."
			)
			.positional("group-id", {
				type: "string",
				description:
					"The group identifier for a SCIM Group resource. For system groups this is prefixed \`cloudflare-v1-<permissionGroupTag>\`; for custom user groups this is a UUID-style tag.",
				demandOption: true,
			}),
		{
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <group-id>",
	describe: "Patch SCIM Group",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "scim groups edit",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.body === undefined && argv.file === undefined) {
					throw new Error(
						"--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
					);
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf scim groups edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: { "group-id": String(argv["group-id"] ?? "") },
							request: prepareApiRequest(
								client,
								"PATCH",
								`/accounts/${accountId}/scim/v2/Groups/${encodeURIComponent(String(argv["group-id"]))}`,
								{
									body: fileContent,
									headers: { "Content-Type": "application/scim+json" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/scim/v2/Groups/${encodeURIComponent(String(argv["group-id"]))}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/scim+json" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf scim groups edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: { "group-id": String(argv["group-id"] ?? "") },
							request: prepareApiRequest(
								client,
								"PATCH",
								`/accounts/${accountId}/scim/v2/Groups/${encodeURIComponent(String(argv["group-id"]))}`,
								{
									body: bodyData,
									headers: { "Content-Type": "application/scim+json" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/scim/v2/Groups/${encodeURIComponent(String(argv["group-id"]))}`,
							{
								body: bodyData,
								headers: { "Content-Type": "application/scim+json" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
			}
		),
};

export default command;
