import operation from "../../_operations/email-security/impersonation-registry/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/email-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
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
				"$0 email-security impersonation-registry edit <impersonation-registry-id>\n\nUpdates an existing impersonation registry entry. Only provided fields will be modified. Directory-synced entries can't be updated."
			)
			.positional("impersonation-registry-id", {
				type: "string",
				description: "Impersonation registry entry identifier.",
				demandOption: true,
			}),
		{
			comments: {
				type: "string",
				description: "Optional note describing the entry.",
			},
			"directory-id": {
				type: "number",
				description:
					"Identifier of the directory the entry was synced from, when directory-synced.",
			},
			"directory-node-id": {
				type: "number",
				description:
					"Identifier of the directory node the entry was synced from, when directory-synced.",
			},
			email: {
				type: "string",
				description: "Email address (or pattern) of the protected identity.",
			},
			"external-directory-node-id": {
				type: "string",
				description: "Deprecated. External identifier of the directory node.",
				deprecated: true,
			},
			"is-email-regex": {
				type: "boolean",
				description:
					"Whether `email` is a regular expression instead of a literal address.",
			},
			name: {
				type: "string",
				description: "Display name of the protected identity.",
			},
			provenance: {
				type: "string",
				description: "Source the entry was created from.",
				choices: [
					"A1S_INTERNAL",
					"SNOOPY-CASB_OFFICE_365",
					"SNOOPY-OFFICE_365",
					"SNOOPY-GOOGLE_DIRECTORY",
				],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Update an impersonation registry entry.",
			},
		}
	)
		.coerce("directory-id", finiteNumber("--directory-id"))
		.coerce("directory-node-id", finiteNumber("--directory-node-id"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <impersonation-registry-id>",
	describe: "Update an impersonation registry entry",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security impersonation-registry edit",
				classification: {
					safeFlags: ["is-email-regex", "provenance", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-security impersonation-registry edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email-security/settings/impersonation_registry/${argv["impersonation-registry-id"] == null ? "<impersonation-registry-id>" : encodeURIComponent(String(argv["impersonation-registry-id"]))}`,
						pathParams: {
							"impersonation-registry-id": String(
								argv["impersonation-registry-id"] ?? ""
							),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										comments: argv["comments"],
										directory_id: argv["directory-id"],
										directory_node_id: argv["directory-node-id"],
										email: argv["email"],
										external_directory_node_id:
											argv["external-directory-node-id"],
										is_email_regex: argv["is-email-regex"],
										name: argv["name"],
										provenance: argv["provenance"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							impersonation_registry_id: argv["impersonation-registry-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					comments: argv["comments"],
					directory_id: argv["directory-id"],
					directory_node_id: argv["directory-node-id"],
					email: argv["email"],
					external_directory_node_id: argv["external-directory-node-id"],
					is_email_regex: argv["is-email-regex"],
					name: argv["name"],
					provenance: argv["provenance"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						impersonation_registry_id: argv["impersonation-registry-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
