import operation from "../../_operations/monetization/rules/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/monetization.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 monetization rules update\n\nReplaces the zone's Payment Required ruleset with the submitted desired state. Submit an empty rules array to clear all payment rules."
		),
		{
			rules: {
				type: "string",
				description:
					'Full desired Payment Required ruleset. An empty array clears all payment rules. The ruleset may contain at most 40 unique wallet addresses; address comparison is case-insensitive. Every address must pass wallet screening before deployment. Provide as a JSON array of objects. Shape: [({"address": string, "expression": string, "price": string, "scheme": "exact" | "upto", "description"?: string, ...more} | ...more)]. ? marks optional keys.',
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
	command: "update",
	describe: "Deploy payment ruleset",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "monetization rules update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["rules"] === undefined) {
						throw new Error(
							"--rules is required (or pass --body with this field set)."
						);
					}
				};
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
							command: "cf monetization rules update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					rules: parseObjectArray(argv["rules"], "rules"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf monetization rules update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
