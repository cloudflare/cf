import operation from "../../_operations/brand-protection/queries/undismiss.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * undismiss command
 * @generated from apis/overlays/brand-protection.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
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
				"$0 brand-protection queries undismiss <domain-id>\n\nRemoves the dismissed status from a matched domain for one domain query. Undismissing a domain in one query does not affect other queries. Get `domain_id` from List domain matches with `include_domain_id=true`. Undismissing a match that is not dismissed succeeds. If the query or match does not exist, the request fails with error code 404."
			)
			.positional("domain-id", {
				type: "string",
				description:
					"ID of the matched domain, as returned in \`domain_id\` by List domain matches with \`include_domain_id=true\`.",
				demandOption: true,
			}),
		{
			"query-id": {
				type: "string",
				description: "ID of the domain query that the match belongs to.",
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
	command: "undismiss <domain-id>",
	describe: "Undismiss a domain match",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "brand-protection queries undismiss",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf brand-protection queries undismiss",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"query-id": String(argv["query-id"] ?? ""),
							"domain-id": String(argv["domain-id"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							query_id: argv["query-id"],
							domain_id: argv["domain-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						account_id: accountId,
						query_id: argv["query-id"],
						domain_id: argv["domain-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
