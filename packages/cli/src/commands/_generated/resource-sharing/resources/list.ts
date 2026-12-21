import operation from "../../_operations/resource-sharing/resources/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/resource-sharing.ts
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
		yargs.usage(
			"$0 resource-sharing resources list\n\nList share resources by share ID."
		),
		{
			"share-id": {
				type: "string",
				description: "Share identifier tag.",
				demandOption: true,
			},
			status: {
				type: "string",
				description: "Filter share resources by status.",
				choices: ["active", "deleting", "deleted"],
			},
			"resource-type": {
				type: "string",
				description: "Filter share resources by resource_type.",
				choices: [
					"custom-ruleset",
					"gateway-policy",
					"gateway-destination-ip",
					"gateway-block-page-settings",
					"gateway-extended-email-matching",
					"idp-federation-grant",
					"trust-grant",
				],
			},
			page: {
				type: "number",
				description: "Page number. Defaults to `1` when omitted.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description:
					"Number of objects to return per page. Defaults to `20` when omitted.",
				defaultDescription: "20",
			},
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
	describe: "List share resources by share ID",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "resource-sharing resources list",
				classification: {
					safeFlags: ["status", "resource-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					resource_type: argv["resource-type"],
					page: argv["page"],
					per_page: argv["per-page"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf resource-sharing resources list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/shares/${argv["share-id"] == null ? "<share-id>" : encodeURIComponent(String(argv["share-id"]))}/resources`,
						pathParams: { "share-id": String(argv["share-id"] ?? "") },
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
						share_id: argv["share-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
