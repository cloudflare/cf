import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, requestApi } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organization-policies enforce-twofactor exclusions create <excluded-account-id>\n\nAdds an idempotent whole-Account exclusion within the root policy's tree. A later exclusion releases only this policy's lock asynchronously, without changing the Account's current 2FA value."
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
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <excluded-account-id>",
	describe: "Exclude one Account from enforce-twofactor",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organization-policies enforce-twofactor exclusions create",
				classification: {
					safeFlags: ["dry-run"],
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
							"cf organization-policies enforce-twofactor exclusions create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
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

				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/enforce-twofactor/exclusions/${encodeURIComponent(String(argv["excluded-account-id"]))}`,
						{ headers: Object.keys(headers).length > 0 ? headers : undefined }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
