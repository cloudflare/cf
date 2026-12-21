import operation from "../../_operations/email-security/domains/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/email-security.ts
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
			"$0 email-security domains list\n\nReturns a paginated list of email domains protected by Email Security. Includes domain configuration, delivery modes, and authorization status. Supports filtering by delivery mode and integration ID."
		),
		{
			page: {
				type: "number",
				description: "Current page within paginated list of results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "The number of results per page. Maximum value is 1000.",
				defaultDescription: "20",
			},
			search: {
				type: "string",
				description: "Search term for filtering records. Behavior may change.",
			},
			order: {
				type: "string",
				description: "Field to sort by.",
				choices: ["domain", "created_at"],
			},
			direction: {
				type: "string",
				description: "The sorting direction.",
				choices: ["asc", "desc"],
			},
			"allowed-delivery-mode": {
				type: "string",
				description: "Delivery mode to filter by.",
				choices: ["DIRECT", "BCC", "JOURNAL", "API", "RETRO_SCAN"],
			},
			domain: {
				type: "string",
				array: true,
				description: "Domain names to filter by.",
			},
			"active-delivery-mode": {
				type: "string",
				description: "Currently active delivery mode to filter by.",
				choices: ["DIRECT", "BCC", "JOURNAL", "API", "RETRO_SCAN"],
			},
			"integration-id": {
				type: "string",
				description: "Integration ID to filter by.",
			},
			status: {
				type: "string",
				description: "Filters response to domains with the provided status.",
				choices: ["PENDING", "ACTIVE", "FAILED", "TIMEOUT"],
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
	describe: "List protected email domains",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security domains list",
				classification: {
					safeFlags: [
						"order",
						"direction",
						"allowed-delivery-mode",
						"active-delivery-mode",
						"status",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					search: argv["search"],
					order: argv["order"],
					direction: argv["direction"],
					allowed_delivery_mode: argv["allowed-delivery-mode"],
					domain: argv["domain"],
					active_delivery_mode: argv["active-delivery-mode"],
					integration_id: argv["integration-id"],
					status: argv["status"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf email-security domains list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/email-security/settings/domains`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
