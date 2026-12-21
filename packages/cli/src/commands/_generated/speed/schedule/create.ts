import operation from "../../_operations/speed/schedule/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/speed.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 speed schedule create <url>\n\nCreates a scheduled test for a page."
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
			frequency: {
				type: "string",
				description:
					"The frequency of the scheduled test. Defaults to WEEKLY for free plans, DAILY for paid plans.",
				choices: ["DAILY", "WEEKLY"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <url>",
	describe: "Create scheduled page test",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "speed schedule create",
				classification: {
					safeFlags: ["region", "frequency", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					region: argv["region"],
					frequency: argv["frequency"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf speed schedule create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/speed_api/schedule/${argv["url"] == null ? "<url>" : encodeURIComponent(String(argv["url"]))}`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							url: String(argv["url"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						zone_id: zoneId,
						url: argv["url"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
