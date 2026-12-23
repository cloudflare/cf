import operation from "../../_operations/ai-gateway/custom-domains/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 ai-gateway custom-domains list\n\nLists the custom domains attached to an AI Gateway, including the certificate and validation status of each domain."
		),
		{
			"gateway-id": {
				type: "string",
				description: "Unique identifier of the AI Gateway within the account.",
				demandOption: true,
			},
			page: { type: "number", description: "Page", defaultDescription: "1" },
			"per-page": {
				type: "number",
				description: "Per page",
				defaultDescription: "20",
			},
			status: {
				type: "string",
				description: "Status",
				choices: ["initializing", "pending_dcv", "active", "blocked", "error"],
			},
			search: { type: "string", description: "Search by hostname" },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List custom domains",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway custom-domains list",
				classification: {
					safeFlags: ["status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					status: argv["status"],
					search: argv["search"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-gateway custom-domains list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
