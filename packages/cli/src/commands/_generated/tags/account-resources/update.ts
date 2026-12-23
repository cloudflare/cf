import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/tags.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	getZoneId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 tags account-resources update\n\nCreates or updates tags for a specific account or zone-level resource. Replaces all existing tags for the resource.\n\nRuns against your account. Pass --zone to run against a zone instead. CLOUDFLARE_ZONE_ID is ignored."
		),
		{
			"if-match": {
				type: "string",
				description:
					"ETag value for optimistic concurrency control. When provided, the server will\nverify the current resource ETag matches before applying the write. Returns\n412 Precondition Failed if the resource has been modified since the ETag was\nobtained. Omit this header for unconditional writes.",
			},
			"resource-id": {
				type: "string",
				description: "Identifies the unique resource.",
			},
			"resource-type": {
				type: "string",
				description:
					"Variant descriptions:\n- `worker_version`: Enum for worker_version resource type.\n- `access_application`, `access_group`, `access_service_token`, `account`, `account_ruleset`, `ai_gateway`, `ai_search_instance`, `ai_search_namespace`, `alerting_policy`, `alerting_webhook`, `app_library_application`, `cloudflared_tunnel`, `cws_deployment`, `cws_policy`, `cws_policy_set`, `cws_workload`, `d1_database`, `device`, `durable_object_namespace`, `gateway_list`, `gateway_rule`, `image`, `infrastructure_target`, `kv_namespace`, `load_balancer_monitor`, `load_balancer_pool`, `namespace_worker`, `pages_project`, `queue`, `r2_bucket`, `resource_share`, `stream_live_input`, `stream_video`, `vectorize_index`, `worker`: Enum for base account-level resource types (those with no extra required fields).",
				choices: [
					"worker_version",
					"access_application",
					"access_group",
					"access_service_token",
					"account",
					"account_ruleset",
					"ai_gateway",
					"ai_search_instance",
					"ai_search_namespace",
					"alerting_policy",
					"alerting_webhook",
					"app_library_application",
					"cloudflared_tunnel",
					"cws_deployment",
					"cws_policy",
					"cws_policy_set",
					"cws_workload",
					"d1_database",
					"device",
					"durable_object_namespace",
					"gateway_list",
					"gateway_rule",
					"image",
					"infrastructure_target",
					"kv_namespace",
					"load_balancer_monitor",
					"load_balancer_pool",
					"namespace_worker",
					"pages_project",
					"queue",
					"r2_bucket",
					"resource_share",
					"stream_live_input",
					"stream_video",
					"vectorize_index",
					"worker",
				],
			},
			"worker-id": {
				type: "string",
				description: "Worker ID is required only for worker_version resources",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body schema for setting tags on account-level resources.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Set tags for an account or zone-level resource",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tags account-resources update",
				classification: {
					safeFlags: ["resource-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["if-match"] !== undefined)
					headers["If-Match"] = String(argv["if-match"]);
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["resource-id"] === undefined) {
						argv["resource-id"] = await promptForRequiredField(
							"resource-id",
							"Identifies the unique resource."
						);
					}
					if (argv["resource-type"] === undefined) {
						argv["resource-type"] = await promptForRequiredEnumField(
							"resource-type",
							"Variant descriptions: - \`worker_version\`: Enum for worker_version resource type. - \`access_application\`, \`access_group\`, \`access_service_token\`, \`account\`, \`account_ruleset\`, \`ai_gateway\`, \`ai_search_instance\`, \`ai_search_namespace\`, \`alerting_policy\`, \`alerting_webhook\`, \`app_library_application\`, \`cloudflared_tunnel\`, \`cws_deployment\`, \`cws_policy\`, \`cws_policy_set\`, \`cws_workload\`, \`d1_database\`, \`device\`, \`durable_object_namespace\`, \`gateway_list\`, \`gateway_rule\`, \`image\`, \`infrastructure_target\`, \`kv_namespace\`, \`load_balancer_monitor\`, \`load_balancer_pool\`, \`namespace_worker\`, \`pages_project\`, \`queue\`, \`r2_bucket\`, \`resource_share\`, \`stream_live_input\`, \`stream_video\`, \`vectorize_index\`, \`worker\`: Enum for base account-level resource types (those with no extra required fields).",
							[
								"worker_version",
								"access_application",
								"access_group",
								"access_service_token",
								"account",
								"account_ruleset",
								"ai_gateway",
								"ai_search_instance",
								"ai_search_namespace",
								"alerting_policy",
								"alerting_webhook",
								"app_library_application",
								"cloudflared_tunnel",
								"cws_deployment",
								"cws_policy",
								"cws_policy_set",
								"cws_workload",
								"d1_database",
								"device",
								"durable_object_namespace",
								"gateway_list",
								"gateway_rule",
								"image",
								"infrastructure_target",
								"kv_namespace",
								"load_balancer_monitor",
								"load_balancer_pool",
								"namespace_worker",
								"pages_project",
								"queue",
								"r2_bucket",
								"resource_share",
								"stream_live_input",
								"stream_video",
								"vectorize_index",
								"worker",
							] as const
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountOrZone = argv.zone === undefined ? "accounts" : "zones";
				const accountOrZoneId =
					accountOrZone === "zones"
						? await getZoneId({ zone: argv.zone }, client, {
								quiet: argv.quiet,
								dryRun: argv.dryRun,
							})
						: argv.local
							? LOCAL_ACCOUNT_ID
							: await getAccountId({ dryRun: argv.dryRun });
				if (accountOrZone === "zones") {
					argv.zoneId = accountOrZoneId;
				} else {
					argv.accountId = accountOrZoneId;
				}

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf tags account-resources update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"account-or-zone": String(accountOrZone),
								"account-or-zone-id": String(accountOrZoneId),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/${accountOrZone}/${accountOrZoneId}/tags`,
								{
									body: bodyData,
									headers:
										Object.keys(headers).length > 0 ? headers : undefined,
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/${accountOrZone}/${accountOrZoneId}/tags`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["resource-id"] !== undefined)
					setNestedValue(bodyData, ["resource_id"], argv["resource-id"]);
				if (argv["resource-type"] !== undefined)
					setNestedValue(bodyData, ["resource_type"], argv["resource-type"]);
				if (argv["worker-id"] !== undefined)
					setNestedValue(bodyData, ["worker_id"], argv["worker-id"]);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf tags account-resources update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"account-or-zone": String(accountOrZone),
							"account-or-zone-id": String(accountOrZoneId),
						},
						request: prepareApiRequest(
							client,
							"PUT",
							`/${accountOrZone}/${accountOrZoneId}/tags`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/${accountOrZone}/${accountOrZoneId}/tags`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
