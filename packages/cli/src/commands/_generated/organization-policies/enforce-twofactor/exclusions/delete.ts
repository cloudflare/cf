import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, requestApi } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organization-policies enforce-twofactor exclusions delete <excluded-account-id>\n\nRemoves the stored whole-Account exclusion. While the policy is enabled, reconciliation can then require two-factor authentication on the Account."
			)
			.positional("excluded-account-id", {
				type: "string",
				description: "Lowercase hexadecimal tag of the Account being excluded.",
				demandOption: true,
			}),
		{
			"organization-id": {
				type: "string",
				description:
					"Lowercase hexadecimal tag of the selected root or Sub-Org.",
				demandOption: true,
			},
			"if-policy-revision": {
				type: "string",
				description:
					"Expected local policy edit revision; 0 means no local policy.",
				demandOption: true,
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
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "delete <excluded-account-id>",
	describe: "Remove one enforce-twofactor Account exclusion",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organization-policies enforce-twofactor exclusions delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["if-policy-revision"] !== undefined)
					headers["If-Policy-Revision"] = String(argv["if-policy-revision"]);
				if (argv.dryRun) {
					await formatDryRun({
						command:
							"cf organization-policies enforce-twofactor exclusions delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/policies/enforce-twofactor/exclusions/${argv["excluded-account-id"] == null ? "<excluded-account-id>" : encodeURIComponent(String(argv["excluded-account-id"]))}`,
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
							"excluded-account-id": String(argv["excluded-account-id"] ?? ""),
						},
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `Removing this exclusion makes the Account eligible for two-factor enforcement during reconciliation; its members without two-factor authentication must set it up at their next login.`,
					}))
				) {
					return;
				}

				const result = await withProgress(`Deleting`, async () =>
					requestApi<unknown>(
						client,
						"DELETE",
						`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/enforce-twofactor/exclusions/${encodeURIComponent(String(argv["excluded-account-id"]))}`,
						{ headers: Object.keys(headers).length > 0 ? headers : undefined }
					)
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
