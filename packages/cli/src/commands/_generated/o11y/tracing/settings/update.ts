import operation from "../../../_operations/o11y/tracing/settings/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/o11y.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 o11y tracing settings update\n\nUpdate the zone-level Cloudflare Traces settings."
		),
		{
			destinations: {
				type: "string",
				array: true,
				description:
					"Up to 100 OpenTelemetry destination identifiers that receive traces.",
			},
			enabled: {
				type: "boolean",
				description: "Whether Cloudflare Traces is enabled for the zone.",
			},
			"forward-context": {
				type: "boolean",
				description:
					"Whether trace context is sent externally or across a zone boundary.",
			},
			persist: {
				type: "boolean",
				description: "Whether traces are persisted in Cloudflare.",
			},
			"propagation-policy": {
				type: "string",
				description:
					"When inbound trace context may be continued. Authenticated propagation is not supported yet.",
				choices: ["accept", "authenticated", "reject"],
			},
			"sampling-ratio": {
				type: "number",
				description: "The ratio of requests sampled for tracing, from 0 to 1.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Update zone tracing settings",
			},
		}
	).coerce("sampling-ratio", finiteNumber("--sampling-ratio"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update zone tracing settings",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "o11y tracing settings update",
				classification: {
					safeFlags: [
						"enabled",
						"forward-context",
						"persist",
						"propagation-policy",
						"dry-run",
					],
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
							command: "cf o11y tracing settings update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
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

				// Assemble request body from individual flags
				const bodyData = compactBody({
					destinations: argv["destinations"],
					enabled: argv["enabled"],
					forward_context: argv["forward-context"],
					persist: argv["persist"],
					propagation_policy: argv["propagation-policy"],
					sampling_ratio: argv["sampling-ratio"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf o11y tracing settings update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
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
