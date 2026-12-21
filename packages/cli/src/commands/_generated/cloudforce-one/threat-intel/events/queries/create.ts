import operation from "../../../../_operations/cloudforce-one/threat-intel/events/queries/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 cloudforce-one threat-intel events queries create\n\nSaves an event query under a unique `name`. `query_json` holds the query parameters as a JSON string."
		),
		{
			"validate-only": {
				type: "boolean",
				description:
					"Validate the request, including whether the saved view can have alerts, without saving anything. Returns the view as it would be saved (id 0 on create), or the same error the request would return. Does not check name uniqueness.",
			},
			"alert-enabled": {
				type: "boolean",
				description:
					"Send an hourly notification when new events match this saved view. Receive it by adding the view to a Threat Events saved query notification policy. Turning it on, or changing query_json while it is on, returns 400 with a `saved_view_alert_*` reason when the view cannot alert: the plan does not include alerts, a filter is unsupported or invalid, or there are too many filter conditions. Turning it on also fails when the account is at its limit of saved views with alerts on. Only the first problem found is reported.",
				defaultDescription: "false",
			},
			"alert-rollup-enabled": {
				type: "boolean",
				description:
					"Deprecated and ignored: saved-query alerting and rules were removed.",
				deprecated: true,
				defaultDescription: "false",
			},
			"display-json": {
				type: "string",
				description:
					'Opaque JSON object string owned by the dashboard, holding display settings for the saved view such as added charts. It is not part of the query and does not affect alerts. Example: {"version":1,"charts":["top:ATTACKER","time:ATTACKER:APT%2028"]}. At most 16 KB (16,384 bytes).',
			},
			name: { type: "string", description: "Unique name for the saved query" },
			"query-json": {
				type: "string",
				description: "JSON string containing the query parameters",
			},
			"rule-enabled": {
				type: "boolean",
				description:
					"Deprecated and ignored: saved-query alerting and rules were removed.",
				deprecated: true,
				defaultDescription: "false",
			},
			"rule-scope": {
				type: "string",
				description:
					"Deprecated and ignored: saved-query alerting and rules were removed.",
				deprecated: true,
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a saved event query",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events queries create",
				classification: {
					safeFlags: [
						"validate-only",
						"alert-enabled",
						"alert-rollup-enabled",
						"rule-enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					dry_run: argv["validate-only"],
				};
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Unique name for the saved query"
						);
					}
					if (argv["query-json"] === undefined) {
						argv["query-json"] = await promptForRequiredField(
							"query-json",
							"JSON string containing the query parameters"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events queries create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/queries/create`,
						pathParams: {},
						query: queryParams,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										alert_enabled: argv["alert-enabled"],
										alert_rollup_enabled: argv["alert-rollup-enabled"],
										display_json: argv["display-json"],
										name: argv["name"],
										query_json: argv["query-json"],
										rule_enabled: argv["rule-enabled"],
										rule_scope: argv["rule-scope"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const qs = new URLSearchParams(
						Object.entries(queryParams)
							.filter(([, v]) => v !== undefined)
							.map(([k, v]) => [k, String(v)])
					).toString();
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							...queryParams,
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					alert_enabled: argv["alert-enabled"],
					alert_rollup_enabled: argv["alert-rollup-enabled"],
					display_json: argv["display-json"],
					name: argv["name"],
					query_json: argv["query-json"],
					rule_enabled: argv["rule-enabled"],
					rule_scope: argv["rule-scope"],
				});
				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
