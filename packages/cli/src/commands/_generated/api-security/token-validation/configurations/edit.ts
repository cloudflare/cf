import operation from "../../../_operations/api-security/token-validation/configurations/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/api-security.ts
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
				"$0 api-security token-validation configurations edit <config-id>\n\nUpdates only the supplied fields on a JWT validation configuration."
			)
			.positional("config-id", {
				type: "string",
				description: "Token Configuration ID",
				demandOption: true,
			}),
		{
			description: { type: "string", description: "The description field" },
			title: { type: "string", description: "The title field" },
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
	command: "edit <config-id>",
	describe: "Edit a token validation configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "api-security token-validation configurations edit",
				classification: {
					safeFlags: ["dry-run"],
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
							command: "cf api-security token-validation configurations edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"config-id": String(argv["config-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								config_id: argv["config-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							config_id: argv["config-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
					title: argv["title"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf api-security token-validation configurations edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"config-id": String(argv["config-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							config_id: argv["config-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						config_id: argv["config-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
