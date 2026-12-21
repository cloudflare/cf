import operation from "../../_operations/tags/resources/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/tags.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 tags resources list\n\nLists all tagged resources for an account."
		),
		{
			"include-navigation": {
				type: "boolean",
				description:
					"Resolve current namespace Worker navigation by immutable child tag. Optional read-only navigation is omitted for deleted or unresolved children. Lookups are limited to this page, at most five concurrently, with a shared two-second budget. Tag identity, ETag, filters and pagination are unchanged; name filtering still uses the stored resource name. Defaults to false.",
				defaultDescription: "false",
			},
			type: {
				type: "string",
				array: true,
				description:
					"Filter by resource type. Can be repeated to filter by multiple types (OR logic). Example: ?type=zone&type=worker",
				choices: [
					"access_application",
					"access_application_policy",
					"access_group",
					"access_service_token",
					"account",
					"account_ruleset",
					"ai_gateway",
					"ai_search_instance",
					"ai_search_namespace",
					"alerting_policy",
					"alerting_webhook",
					"api_gateway_operation",
					"app_library_application",
					"cloudflared_tunnel",
					"custom_certificate",
					"custom_hostname",
					"cws_deployment",
					"cws_policy",
					"cws_policy_set",
					"cws_workload",
					"d1_database",
					"device",
					"dns_record",
					"durable_object_namespace",
					"gateway_list",
					"gateway_rule",
					"healthcheck",
					"image",
					"infrastructure_target",
					"kv_namespace",
					"load_balancer",
					"load_balancer_monitor",
					"load_balancer_pool",
					"managed_client_certificate",
					"namespace_worker",
					"pages_project",
					"queue",
					"r2_bucket",
					"resource_share",
					"stream_live_input",
					"stream_video",
					"vectorize_index",
					"worker",
					"worker_route",
					"worker_version",
					"zone",
					"zone_ruleset",
				],
			},
			name: {
				type: "string",
				description:
					"Filter by resource name. Performs a case-insensitive substring match. Example: ?name=my-zone",
			},
			id: {
				type: "string",
				array: true,
				description:
					"Filter by resource ID. Can be repeated up to 50 times to filter by multiple IDs. Example: ?id=abc&id=def",
			},
			"case-insensitive": {
				type: "boolean",
				description:
					"Match `tag` keys and values case-insensitively. Stored casing is unchanged. Example: ?tag=environment=production&case_insensitive=true",
				defaultDescription: "false",
			},
			tag: {
				type: "string",
				array: true,
				description:
					"Filter resources by tag criteria. This parameter can be repeated multiple times, with AND logic between parameters.\n\nSupported syntax:\n- **Key-only**: `tag=<key>` - Resource must have the tag key (e.g., `tag=production`)\n- **Key-value**: `tag=<key>=<value>` - Resource must have the tag with specific value (e.g., `tag=env=prod`)\n- **Multiple values (OR)**: `tag=<key>=<v1>,<v2>` - Resource must have tag with any of the values (e.g., `tag=env=prod,staging`)\n- **Negate key-only**: `tag=!<key>` - Resource must not have the tag key (e.g., `tag=!archived`)\n- **Negate key-value**: `tag=<key>!=<value>` - Resource must not have the tag with specific value (e.g., `tag=region!=us-west-1`)\n\nMultiple tag parameters are combined with AND logic.",
			},
			cursor: { type: "string", description: "Cursor for pagination." },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("type", (values: string[]) =>
		values.flatMap((value) => value.split(","))
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List tagged resources",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tags resources list",
				classification: {
					safeFlags: ["include-navigation", "case-insensitive", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					include_navigation: argv["include-navigation"],
					type: argv["type"],
					name: argv["name"],
					id: argv["id"],
					case_insensitive: argv["case-insensitive"],
					tag: argv["tag"],
					cursor: argv["cursor"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf tags resources list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/tags/resources`,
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
