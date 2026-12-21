import operation from "../../_operations/cloudforce-one/requests/create.js";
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
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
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
				"$0 cloudforce-one requests create <project-type>\n\nCreates a new Request for Information with the specified project type and details."
			)
			.positional("project-type", {
				type: "string",
				description: "RFI project type",
				demandOption: true,
			}),
		{
			description: {
				type: "string",
				description:
					"RFI description (optional). Defaults to an empty string when omitted.",
			},
			"event-id": { type: "string", description: "Optional related event ID" },
			metadata: {
				type: "string",
				description:
					'Optional metadata fields specific to the RFI type. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			priority: {
				type: "string",
				description:
					"RFI priority. Four-level projects use `low`, `routine`, `high`, `urgent`; existing projects retain legacy `low`->routine compatibility. `medium`, `critical`, and `unknown` remain accepted legacy aliases. Defaults to `routine`.",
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
				description: "Optional request type for the request",
			},
			"subtype-id": { type: "string", description: "Optional subtype ID" },
			title: {
				type: "string",
				description:
					"RFI title (optional). When omitted, the server generates a summary from the request type and readable ID.",
			},
			tlp: {
				type: "string",
				description:
					"Traffic Light Protocol level. Canonical values are `clear`, `green`, `amber`, `amber-strict`, `red`, `purple`. `white` and `amber+strict` are accepted input aliases; responses always use the canonical spelling.",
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
	command: "create <project-type>",
	describe: "Creates a new RFI",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one requests create",
				classification: {
					safeFlags: ["priority", "tlp", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one requests create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/requests/${argv["project-type"] == null ? "<project-type>" : encodeURIComponent(String(argv["project-type"]))}`,
						pathParams: { "project-type": String(argv["project-type"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											description: argv["description"],
											eventId: argv["event-id"],
											metadata: parseJsonMap(argv["metadata"], "metadata"),
											priority: argv["priority"],
											request_type: argv["request-type"],
											subtypeId: argv["subtype-id"],
											title: argv["title"],
											tlp: argv["tlp"],
										},
										[["metadata"]]
									),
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							project_type: argv["project-type"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						description: argv["description"],
						eventId: argv["event-id"],
						metadata: parseJsonMap(argv["metadata"], "metadata"),
						priority: argv["priority"],
						request_type: argv["request-type"],
						subtypeId: argv["subtype-id"],
						title: argv["title"],
						tlp: argv["tlp"],
					},
					[["metadata"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						project_type: argv["project-type"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
