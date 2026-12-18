import operation from "../../_operations/waiting-rooms/events/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/waiting-rooms.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage("$0 waiting-rooms events list\n\nLists events for a waiting room.")
		.option("waiting-room-id", {
			type: "string",
			description: "Waiting room ID",
			demandOption: true,
		})
		.option("page", {
			type: "number",
			description: "Page number of paginated results.",
		})
		.coerce("page", finiteNumber("--page"))
		.option("per-page", {
			type: "number",
			description:
				"Maximum number of results per page. Must be a multiple of 5.",
		})
		.coerce("per-page", finiteNumber("--per-page"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List events",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "waiting-rooms events list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
				};
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							zone_id: zoneId,
							waiting_room_id: argv["waiting-room-id"],
							...queryParams,
						},
						{
							command: "cf waiting-rooms events list",
							path: "/zones/{zone_id}/waiting_rooms/{waiting_room_id}/events",
							pathParams: {
								zone_id: "zone-id",
								waiting_room_id: "waiting-room-id",
							},
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						zone_id: zoneId,
						waiting_room_id: argv["waiting-room-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
