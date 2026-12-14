import operation from "../../_operations/cloudforce-one/requests/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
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
				"$0 cloudforce-one requests update <request-id>\n\nUpdates an existing RFI with the provided fields. Only provided fields will be updated."
			)
			.positional("request-id", {
				type: "string",
				description: "RFI UUID",
				demandOption: true,
			}),
		{
			"project-type": {
				type: "string",
				description:
					"RFI project type. Valid values: threat-intelligence, incident-response, ir-emergency-response, table-top, pentest, irp, threat-hunting, cybersecurity-assessment, react-general, legal-response, soc-alerts, demo",
				demandOption: true,
			},
			description: { type: "string", description: "RFI description" },
			"event-id": { type: "string", description: "Optional related event ID" },
			priority: {
				type: "string",
				description:
					"RFI priority. Four-level projects use a distinct `low` level; existing projects retain legacy `low`->routine compatibility. `medium`, `critical`, and `unknown` remain accepted legacy aliases.",
				choices: [
					"low",
					"routine",
					"high",
					"urgent",
					"unknown",
					"medium",
					"critical",
				],
			},
			"request-type": {
				type: "string",
				description:
					"Request type. May only be changed while the request is still open; changing it recalculates the request's token cost.",
			},
			"subtype-id": { type: "string", description: "Optional subtype ID" },
			summary: { type: "string", description: "RFI summary" },
			title: {
				type: "string",
				description: "RFI title (alias for summary field)",
			},
			tlp: {
				type: "string",
				description:
					"Traffic Light Protocol level. `white` and `amber+strict` are accepted input aliases; responses always use the canonical spelling.",
				choices: [
					"clear",
					"green",
					"amber",
					"amber-strict",
					"red",
					"purple",
					"white",
					"amber+strict",
				],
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
	command: "update <request-id>",
	describe: "Update an RFI",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one requests update",
				classification: {
					safeFlags: ["priority", "tlp", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one requests update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/requests/${argv["project-type"] == null ? "<project-type>" : encodeURIComponent(String(argv["project-type"]))}/${argv["request-id"] == null ? "<request-id>" : encodeURIComponent(String(argv["request-id"]))}`,
						pathParams: {
							"project-type": String(argv["project-type"] ?? ""),
							"request-id": String(argv["request-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										description: argv["description"],
										eventId: argv["event-id"],
										priority: argv["priority"],
										request_type: argv["request-type"],
										subtypeId: argv["subtype-id"],
										summary: argv["summary"],
										title: argv["title"],
										tlp: argv["tlp"],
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
							project_type: argv["project-type"],
							request_id: argv["request-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
					eventId: argv["event-id"],
					priority: argv["priority"],
					request_type: argv["request-type"],
					subtypeId: argv["subtype-id"],
					summary: argv["summary"],
					title: argv["title"],
					tlp: argv["tlp"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						project_type: argv["project-type"],
						request_id: argv["request-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
