import operation from "../../../_operations/web-assets/discovery/operations/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/web-assets.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 web-assets discovery operations get <discovery-id>\n\nReturns a discovered web or API operation by discovery ID."
		)
		.positional("discovery-id", {
			type: "string",
			description: "Discovery ID of a discovered operation",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <discovery-id>",
	describe: "Get a discovered web or API operation",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "web-assets discovery operations get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ zone_id: zoneId, discovery_id: argv["discovery-id"] },
						{
							command: "cf web-assets discovery operations get",
							path: "/zones/{zone_id}/api_gateway/discovery/operations/{discovery_id}",
							pathParams: { zone_id: "zone-id", discovery_id: "discovery-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						zone_id: zoneId,
						discovery_id: argv["discovery-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
