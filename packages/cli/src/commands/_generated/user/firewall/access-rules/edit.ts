import operation from "../../../_operations/user/firewall/access-rules/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 user firewall access-rules edit <rule-id>\n\nUpdates an IP Access rule defined at the user level. You can only update the rule action (`mode` parameter) and notes."
			)
			.positional("rule-id", {
				type: "string",
				description: "Unique identifier for a rule.",
				demandOption: true,
			}),
		{
			"access-rule-mode": {
				type: "string",
				description: "The action to apply to a matched request.",
				choices: [
					"block",
					"challenge",
					"whitelist",
					"js_challenge",
					"managed_challenge",
				],
			},
			notes: {
				type: "string",
				description:
					"An informative summary of the rule, typically used as a reminder or explanation.",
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
	command: "edit <rule-id>",
	describe: "Update an IP Access rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user firewall access-rules edit",
				classification: {
					safeFlags: ["access-rule-mode", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf user firewall access-rules edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: { "rule-id": String(argv["rule-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								rule_id: argv["rule-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, rule_id: argv["rule-id"] })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					mode: argv["access-rule-mode"],
					notes: argv["notes"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf user firewall access-rules edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: { "rule-id": String(argv["rule-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							rule_id: argv["rule-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, rule_id: argv["rule-id"] })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
