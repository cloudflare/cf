import operation from "../../../_operations/speed/pages/tests/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/speed.ts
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
				"$0 speed pages tests create <url>\n\nStarts a test for a specific webpage, in a specific region."
			)
			.positional("url", {
				type: "string",
				description: "A URL.",
				demandOption: true,
			}),
		{
			region: {
				type: "string",
				description: "A test region.",
				choices: [
					"asia-east1",
					"asia-northeast1",
					"asia-northeast2",
					"asia-south1",
					"asia-southeast1",
					"australia-southeast1",
					"europe-north1",
					"europe-southwest1",
					"europe-west1",
					"europe-west2",
					"europe-west3",
					"europe-west4",
					"europe-west8",
					"europe-west9",
					"me-west1",
					"southamerica-east1",
					"us-central1",
					"us-east1",
					"us-east4",
					"us-south1",
					"us-west1",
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
	command: "create <url>",
	describe: "Start page test",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "speed pages tests create",
				classification: {
					safeFlags: ["region", "dry-run"],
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
							command: "cf speed pages tests create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								url: String(argv["url"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								url: argv["url"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							url: argv["url"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					region: argv["region"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf speed pages tests create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							url: String(argv["url"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							url: argv["url"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						url: argv["url"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
