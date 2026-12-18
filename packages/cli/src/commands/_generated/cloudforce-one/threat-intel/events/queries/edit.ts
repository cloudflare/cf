import operation from "../../../../_operations/cloudforce-one/threat-intel/events/queries/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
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
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cloudforce-one threat-intel events queries edit <query-id>\n\nUpdates the given fields of a saved event query."
			)
			.positional("query-id", {
				type: "string",
				description: "Event query ID",
				demandOption: true,
			}),
		{
			"alert-enabled": {
				type: "boolean",
				description:
					"Send an hourly notification when new events match this saved view. Receive it by adding the view to a Threat Events saved query notification policy.",
			},
			"alert-rollup-enabled": {
				type: "boolean",
				description:
					"Deprecated and ignored: saved-query alerting and rules were removed.",
				deprecated: true,
			},
			"display-json": {
				type: "string",
				description:
					'Opaque JSON object string owned by the dashboard, holding display settings for the saved view such as added charts. It is not part of the query and does not affect alerts. Example: {"version":1,"charts":["top:ATTACKER","time:ATTACKER:APT%2028"]}. At most 16 KB (16,384 bytes). Omit to leave unchanged; null clears it.',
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
	command: "edit <query-id>",
	describe: "Update a saved event query",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events queries edit",
				classification: {
					safeFlags: [
						"alert-enabled",
						"alert-rollup-enabled",
						"rule-enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events queries edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/queries/${argv["query-id"] == null ? "<query-id>" : encodeURIComponent(String(argv["query-id"]))}`,
						pathParams: { "query-id": String(argv["query-id"] ?? "") },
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							query_id: argv["query-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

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
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						query_id: argv["query-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
