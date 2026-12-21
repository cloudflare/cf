import operation from "../../_operations/secrets-store/secrets/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/secrets-store.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage("$0 secrets-store secrets list\n\nLists all store secrets."),
		{
			"store-id": {
				type: "string",
				description: "Store identifier.",
				demandOption: true,
			},
			direction: {
				type: "string",
				description: "Direction to sort objects.",
				choices: ["asc", "desc"],
				defaultDescription: '"desc"',
			},
			page: { type: "number", description: "Page number." },
			"per-page": {
				type: "number",
				description: "Number of objects to return per page.",
			},
			search: {
				type: "string",
				description:
					"Search secrets using a filter string, filtering across name and comment.",
			},
			order: {
				type: "string",
				description: "Order secrets by values in the given field.",
				choices: ["name", "comment", "created", "modified", "status"],
				defaultDescription: '"created"',
			},
			scopes: {
				type: "string",
				array: true,
				description: "Only secrets with the given scopes will be returned.",
				choices: [
					"workers",
					"ai_gateway",
					"dex",
					"access",
					"containers",
					"websearch",
					"agents",
				],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"))
		.coerce("scopes", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List store secrets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "secrets-store secrets list",
				classification: {
					safeFlags: ["direction", "order", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					direction: argv["direction"],
					page: argv["page"],
					per_page: argv["per-page"],
					search: argv["search"],
					order: argv["order"],
					scopes: argv["scopes"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf secrets-store secrets list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/secrets_store/stores/${argv["store-id"] == null ? "<store-id>" : encodeURIComponent(String(argv["store-id"]))}/secrets`,
						pathParams: { "store-id": String(argv["store-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						store_id: argv["store-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
