import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/organizations.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, requestApi } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 organizations accounts list\n\nRetrieve the accounts attached to a specific organization. By default only accounts immediately attached to the organization are returned and accounts attached to sub-organizations are not included. Set `include_descendants=true` to also return the accounts attached to every sub-organization below it, at any depth. Each account carries `parent_organization_id`. Use `page_token` and `page_size` for cursor pagination. The default response uses Account fields; `Accept: application/json; legacy=true` requests the LegacyAccount representation."
		),
		{
			"organization-id": {
				type: "string",
				description:
					"The ID of the organization to retrieve a list of accounts for.",
				demandOption: true,
			},
			"account-pubname": {
				type: "string",
				description:
					"(case-sensitive) Filter the list of accounts to where the account_pubname is equal to\na particular string.",
				deprecated: true,
			},
			"account-pubname-starts-with": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the account_pubname starts with\na particular string.",
				deprecated: true,
			},
			"account-pubname-ends-with": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the account_pubname ends with\na particular string.",
				deprecated: true,
			},
			"account-pubname-contains": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the account_pubname contains\na particular string.",
				deprecated: true,
			},
			name: {
				type: "string",
				description:
					"(case-sensitive) Filter the list of accounts to where the name is equal to a\nparticular string. At most one of `name`, `name.startsWith`, `name.endsWith`,\nor `name.contains` may be supplied per request.",
			},
			"name-starts-with": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the name starts with a\nparticular string.",
			},
			"name-ends-with": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the name ends with a particular\nstring.",
			},
			"name-contains": {
				type: "string",
				description:
					"(case-insensitive) Filter the list of accounts to where the name contains a particular\nstring.",
			},
			status: {
				type: "string",
				description:
					"Filter accounts by lifecycle status. Defaults to `active`.",
				choices: ["active", "deleted"],
			},
			"order-by": {
				type: "string",
				description:
					"Field to order results by. Currently supported values: `account_name`.",
				choices: ["account_name"],
			},
			direction: {
				type: "string",
				description:
					"Sort direction for the order_by field. Valid values: `asc`, `desc`.\nDefaults to `asc` when order_by is specified.",
				choices: ["asc", "desc"],
			},
			"include-tags": {
				type: "boolean",
				description:
					"Include Account tags from the resource tag mirror. Omit this parameter to preserve the existing Account response shape.",
			},
			"include-total": {
				type: "boolean",
				description:
					"Whether to calculate and return the exact result_info.total_size for cursor\npagination. Defaults to true. When false, total_size is omitted. page_size and\ninclude_total may change between pages; next_page_token remains the authoritative\ncontinuation signal.",
				defaultDescription: "true",
			},
			"include-descendants": {
				type: "boolean",
				description:
					"When true, returns the accounts attached to the organization and to every\nsub-organization below it, at any depth. Use `parent_organization_id` on each\naccount to see where it is attached. Only active sub-organizations contribute\naccounts: the accounts attached directly to a deleted sub-organization are omitted,\neven with `status=deleted`, but active sub-organizations below it are still\nincluded. Page tokens from a subtree listing (`true`) cannot be used in a direct\nlisting (`false` or omitted), or the reverse. Does not apply to\n`GET /tenants/{tenant_id}/accounts`. Defaults to false.",
				defaultDescription: "false",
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
			accept: {
				type: "string",
				description:
					"Request `application/json; legacy=true` for the LegacyAccount representation.",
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
	describe: "List organization accounts",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations accounts list",
				classification: {
					safeFlags: [
						"status",
						"order-by",
						"direction",
						"include-tags",
						"include-total",
						"include-descendants",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					account_pubname: argv["account-pubname"],
					"account_pubname.startsWith": argv["account-pubname-starts-with"],
					"account_pubname.endsWith": argv["account-pubname-ends-with"],
					"account_pubname.contains": argv["account-pubname-contains"],
					name: argv["name"],
					"name.startsWith": argv["name-starts-with"],
					"name.endsWith": argv["name-ends-with"],
					"name.contains": argv["name-contains"],
					status: argv["status"],
					order_by: argv["order-by"],
					direction: argv["direction"],
					include_tags: argv["include-tags"],
					include_total: argv["include-total"],
					include_descendants: argv["include-descendants"],
					page_token: argv["page-token"],
					page_size: argv["page-size"],
				};

				const headers: Record<string, string> = {};
				if (argv["accept"] !== undefined)
					headers["Accept"] = String(argv["accept"]);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organizations accounts list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/accounts`,
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						query: queryParams,
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					requestApi<unknown>(
						client,
						"GET",
						`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/accounts`,
						{
							query: queryParams,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
