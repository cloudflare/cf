import operation from "../../_operations/cloudforce-one/rules/update.js";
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
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage("$0 cloudforce-one rules update <id>\n\nUpdates an existing rule.")
			.positional("id", {
				type: "string",
				description: "The unique identifier for the rule.",
				demandOption: true,
			}),
		{
			"commit-message": {
				type: "string",
				description:
					"Human-readable justification for this change. Required for internal-account submissions; optional for customer accounts and automated sync.",
			},
			content: { type: "string", description: "The content field" },
			description: {
				type: "string",
				description:
					"Human-readable description of the rule. Auto-extracted from YARA meta if present.",
			},
			enabled: {
				type: "boolean",
				description: "Whether this rule is active for dice consumers.",
			},
			"is-public": {
				type: "boolean",
				description: "Whether this rule is visible to other internal accounts.",
			},
			meta: {
				type: "string",
				description:
					"Adds YARA meta entries to the rule's meta block and stores them in rule_meta alongside content metadata. Use valid YARA identifiers for keys; exclude 'name', 'enabled', and 'description'. You may repeat keys. Provide as a JSON array of objects. Shape: [{\"key\": string, \"value\": (string | number | boolean)}].",
			},
			name: { type: "string", description: "The name field" },
			namespaces: {
				type: "string",
				array: true,
				description: "The namespaces field",
			},
			path: {
				type: "string",
				description: "Path change goes through approval workflow.",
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
	command: "update <id>",
	describe: "Update a rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one rules update",
				classification: {
					safeFlags: ["enabled", "is-public", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one rules update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/rules/${argv["id"] == null ? "<id>" : encodeURIComponent(String(argv["id"]))}`,
						pathParams: { id: String(argv["id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										commit_message: argv["commit-message"],
										content: argv["content"],
										description: argv["description"],
										enabled: argv["enabled"],
										is_public: argv["is-public"],
										meta: parseObjectArray(argv["meta"], "meta"),
										name: argv["name"],
										namespaces: argv["namespaces"],
										path: argv["path"],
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
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					commit_message: argv["commit-message"],
					content: argv["content"],
					description: argv["description"],
					enabled: argv["enabled"],
					is_public: argv["is-public"],
					meta: parseObjectArray(argv["meta"], "meta"),
					name: argv["name"],
					namespaces: argv["namespaces"],
					path: argv["path"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
