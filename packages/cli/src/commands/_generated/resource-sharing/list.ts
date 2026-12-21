import operation from "../_operations/resource-sharing/list.js";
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
		yargs.usage("$0 resource-sharing list\n\nLists all account shares."),
		{
			status: {
				type: "string",
				description: "Filter shares by status.",
				choices: ["active", "deleting", "deleted"],
			},
			kind: {
				type: "string",
				description: "Filter shares by kind.",
				choices: ["sent", "received"],
			},
			"target-type": {
				type: "string",
				description: "Filter shares by target_type.",
				choices: ["account", "organization"],
			},
			"resource-types": {
				type: "string",
				array: true,
				description: "Filter share resources by resource_types.",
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
			order: {
				type: "string",
				description: "Order shares by values in the given field.",
				choices: ["name", "created"],
				defaultDescription: '"created"',
			},
			direction: {
				type: "string",
				description: "Direction to sort objects.",
				choices: ["asc", "desc"],
				defaultDescription: '"asc"',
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
			"include-resources": {
				type: "boolean",
				description: "Include resources in the response.",
			},
			"include-recipient-counts": {
				type: "boolean",
				description: "Include recipient counts in the response.",
			},
			"include-tags-from": {
				type: "string",
				description:
					"Include share tags in the response. `api` reads tags from the tag service; `mirror` reads a local, eventually consistent replica. If the tag lookup fails, the response omits `tags`.",
				choices: ["api", "mirror"],
			},
			tag: {
				type: "string",
				array: true,
				description:
					"Filter shares by tag. Each value is either `key=value` (matches shares whose tags contain that key/value pair) or `key` alone (matches shares that have any value for that key). May be repeated; multiple `tag` parameters are ANDed together. Maximum 20 `tag` parameters per request.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("resource-types", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List account shares",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "resource-sharing list",
				classification: {
					safeFlags: [
						"status",
						"kind",
						"target-type",
						"order",
						"direction",
						"include-resources",
						"include-recipient-counts",
						"include-tags-from",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					status: argv["status"],
					kind: argv["kind"],
					target_type: argv["target-type"],
					resource_types: argv["resource-types"],
					order: argv["order"],
					direction: argv["direction"],
					page: argv["page"],
					per_page: argv["per-page"],
					include_resources: argv["include-resources"],
					include_recipient_counts: argv["include-recipient-counts"],
					include_tags_from: argv["include-tags-from"],
					tag: argv["tag"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf resource-sharing list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/shares`,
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
