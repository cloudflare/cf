import operation from "../../_operations/firewall/ua-rules/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/firewall.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredEnumField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 firewall ua-rules create\n\nCreates a new User Agent Blocking rule in a zone."
		),
		{
			"configuration-target": {
				type: "string",
				description:
					"The configuration target. You must set the target to `ua` when specifying a user agent in the rule.",
				choices: ["ua"],
			},
			"configuration-value": {
				type: "string",
				description: "the user agent to exactly match",
			},
			description: {
				type: "string",
				description:
					"An informative summary of the rule. This value is sanitized and any tags will be removed.",
			},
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
			paused: {
				type: "boolean",
				description: "When true, indicates that the rule is currently paused.",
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
	describe: "Create a User Agent Blocking rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "firewall ua-rules create",
				classification: {
					safeFlags: [
						"configuration-target",
						"access-rule-mode",
						"paused",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["access-rule-mode"] === undefined) {
						argv["access-rule-mode"] = await promptForRequiredEnumField(
							"access-rule-mode",
							"The action to apply to a matched request.",
							[
								"block",
								"challenge",
								"whitelist",
								"js_challenge",
								"managed_challenge",
							] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf firewall ua-rules create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/firewall/ua_rules`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											configuration: {
												target: argv["configuration-target"],
												value: argv["configuration-value"],
											},
											description: argv["description"],
											mode: argv["access-rule-mode"],
											paused: argv["paused"],
										},
										[],
										["configuration"]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						configuration: {
							target: argv["configuration-target"],
							value: argv["configuration-value"],
						},
						description: argv["description"],
						mode: argv["access-rule-mode"],
						paused: argv["paused"],
					},
					[],
					["configuration"]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
