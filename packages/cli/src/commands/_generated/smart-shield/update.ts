import operation from "../_operations/smart-shield/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/smart-shield.ts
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
		yargs.usage("$0 smart-shield update\n\nSet Smart Shield Settings."),
		{
			"cache-reserve-value": {
				type: "string",
				description: "Specifies the enablement value of Cache Reserve.",
				choices: ["on", "off"],
			},
			"regional-tiered-cache-value": {
				type: "string",
				description: "Specifies the enablement value of Regional Tiered Cache.",
				choices: ["on", "off"],
			},
			"smart-routing-value": {
				type: "string",
				description: "Specifies the enablement value of Smart Routing.",
				choices: ["on", "off"],
			},
			"smart-tiered-cache-value": {
				type: "string",
				description: "Specifies the enablement value of Smart Tiered Cache.",
				choices: ["on", "off"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). The patch body for Smart Shield.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Patch Smart Shield Settings",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "smart-shield update",
				classification: {
					safeFlags: [
						"cache-reserve-value",
						"regional-tiered-cache-value",
						"smart-routing-value",
						"smart-tiered-cache-value",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf smart-shield update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/smart_shield`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										cache_reserve: {
											value: argv["cache-reserve-value"],
										},
										regional_tiered_cache: {
											value: argv["regional-tiered-cache-value"],
										},
										smart_routing: {
											value: argv["smart-routing-value"],
										},
										smart_tiered_cache: {
											value: argv["smart-tiered-cache-value"],
										},
									}),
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					cache_reserve: {
						value: argv["cache-reserve-value"],
					},
					regional_tiered_cache: {
						value: argv["regional-tiered-cache-value"],
					},
					smart_routing: {
						value: argv["smart-routing-value"],
					},
					smart_tiered_cache: {
						value: argv["smart-tiered-cache-value"],
					},
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
