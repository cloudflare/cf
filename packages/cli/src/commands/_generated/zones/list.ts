import operation from "../_operations/zones/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/zones.ts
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
			"$0 zones list\n\nLists, searches, sorts, and filters your zones. Listing zones across more than 500 accounts is currently not allowed."
		),
		{
			name: {
				type: "string",
				description:
					"A domain name. Optional filter operators can be provided to extend refine the search:\n  * `equal` (default)\n  * `not_equal`\n  * `starts_with`\n  * `ends_with`\n  * `contains`\n  * `starts_with_case_sensitive`\n  * `ends_with_case_sensitive`\n  * `contains_case_sensitive`",
			},
			status: {
				type: "string",
				description: "Specify a zone status to filter by.",
				choices: ["initializing", "pending", "active", "moved"],
			},
			type: {
				type: "string",
				array: true,
				description:
					'Zone types to filter by. Multiple types can be specified as a comma-separated list (e.g., ?type=full,partial,secondary). When this parameter is not provided, zones with type "internal" are excluded from the results.',
				choices: ["full", "partial", "secondary", "internal"],
			},
			"account-id": { type: "string", description: "Filter by an account ID." },
			"account-name": {
				type: "string",
				description:
					"An account Name. Optional filter operators can be provided to extend refine the search:\n  * `equal` (default)\n  * `not_equal`\n  * `starts_with`\n  * `ends_with`\n  * `contains`\n  * `starts_with_case_sensitive`\n  * `ends_with_case_sensitive`\n  * `contains_case_sensitive`",
			},
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of zones per page.",
				defaultDescription: "20",
			},
			order: {
				type: "string",
				description: "Field to order zones by.",
				choices: ["name", "status", "account.id", "account.name", "plan.id"],
			},
			direction: {
				type: "string",
				description: "Direction to order zones.",
				choices: ["asc", "desc"],
			},
			match: {
				type: "string",
				description:
					"Whether to match all search requirements or at least one (any).",
				choices: ["any", "all"],
				defaultDescription: '"all"',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Zones",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zones list",
				classification: {
					safeFlags: ["status", "order", "direction", "match", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					name: argv["name"],
					status: argv["status"],
					type: argv["type"],
					"account.id": argv["account-id"],
					"account.name": argv["account-name"],
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
					match: argv["match"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zones list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
