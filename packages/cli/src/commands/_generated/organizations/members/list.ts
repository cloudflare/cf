import operation from "../../_operations/organizations/members/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/organizations.ts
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
			"$0 organizations members list\n\nList memberships for an Organization."
		),
		{
			"organization-id": {
				type: "string",
				description: "The ID of the organization whose members to list.",
				demandOption: true,
			},
			status: {
				type: "string",
				array: true,
				description:
					"Filter the list of memberships by membership status. Defaults to `active`, `pending`, and `rejected`; pass `canceled` explicitly to include canceled memberships.",
				choices: ["active", "pending", "rejected", "canceled"],
			},
			"user-email": {
				type: "string",
				description: "Filter the list of memberships for a specific email.",
			},
			"user-email-contains": {
				type: "string",
				description:
					"Filter the list of memberships for a specific email that contains a substring.",
			},
			"user-email-starts-with": {
				type: "string",
				description:
					"Filter the list of memberships for a specific email that starts with a substring.",
			},
			"user-email-ends-with": {
				type: "string",
				description:
					"Filter the list of memberships for a specific email that ends with a substring.",
			},
			"page-token": {
				type: "string",
				description:
					"An opaque token returned from the last list response that when\nprovided will retrieve the next page.\n\nParameters used to filter the retrieved list must remain in subsequent\nrequests with a page token.",
			},
			"page-size": {
				type: "number",
				description: "The amount of items to return. Defaults to 10.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("status", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("page-size", finiteNumber("--page-size"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List organization members",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations members list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					"user.email": argv["user-email"],
					"user.email.contains": argv["user-email-contains"],
					"user.email.startsWith": argv["user-email-starts-with"],
					"user.email.endsWith": argv["user-email-ends-with"],
					page_token: argv["page-token"],
					page_size: argv["page-size"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organizations members list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/members`,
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
