import operation from "../../_operations/client-side-security/policies/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/client-side-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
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
				"$0 client-side-security policies update <policy-id>\n\nUpdates the description, action, expression, enabled state, and policy value for a content security rule."
			)
			.positional("policy-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			action: {
				type: "string",
				description: "The action to take if the expression matches",
				choices: ["allow", "log", "add_reporting_directives"],
			},
			description: {
				type: "string",
				description: "A description for the policy",
			},
			enabled: {
				type: "boolean",
				description: "Whether the policy is enabled",
			},
			expression: {
				type: "string",
				description:
					"The expression which must match for the policy to be applied, using the Cloudflare Firewall rule expression syntax",
			},
			value: {
				type: "string",
				description: "The policy which will be applied",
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
	command: "update <policy-id>",
	describe: "Update a content security rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "client-side-security policies update",
				classification: {
					safeFlags: ["action", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf client-side-security policies update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"policy-id": String(argv["policy-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								policy_id: argv["policy-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							policy_id: argv["policy-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					action: argv["action"],
					description: argv["description"],
					enabled: argv["enabled"],
					expression: argv["expression"],
					value: argv["value"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf client-side-security policies update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"policy-id": String(argv["policy-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							policy_id: argv["policy-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						policy_id: argv["policy-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
