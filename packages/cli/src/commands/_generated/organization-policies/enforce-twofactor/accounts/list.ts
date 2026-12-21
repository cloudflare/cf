import operation from "../../../_operations/organization-policies/enforce-twofactor/accounts/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 organization-policies enforce-twofactor accounts list\n\nOwner-only, selected-Org Account monitoring. has_issue filters current recorded issues, not complete failure or health coverage. Failed status and error_code filtering are unavailable. Search uses PostgreSQL lower(), not full Unicode case folding. Refresh to see new matches behind a cursor."
		),
		{
			"organization-id": {
				type: "string",
				description:
					"Lowercase hexadecimal tag of the selected root or Sub-Org.",
				demandOption: true,
			},
			status: {
				type: "string",
				description:
					"Filter by current Account state; failed reporting is not available.",
				choices: ["configured", "applying", "excluded", "removing", "unknown"],
			},
			search: {
				type: "string",
				description:
					"Literal Account name or tag search using database lowercase semantics.",
			},
			"has-issue": {
				type: "boolean",
				description:
					"Current recorded issue presence; omitted includes every Account.",
			},
			"page-size": {
				type: "number",
				description: "Maximum number of Accounts to return per page.",
				defaultDescription: "100",
			},
			"page-token": {
				type: "string",
				description:
					"Opaque continuation cursor; restart after policy or scope changes.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("page-size", finiteNumber("--page-size"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "Page enforce-twofactor Account monitoring",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organization-policies enforce-twofactor accounts list",
				classification: {
					safeFlags: ["status", "has-issue", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					search: argv["search"],
					has_issue: argv["has-issue"],
					page_size: argv["page-size"],
					page_token: argv["page-token"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organization-policies enforce-twofactor accounts list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/policies/enforce-twofactor/accounts`,
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						organization_id: argv["organization-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
