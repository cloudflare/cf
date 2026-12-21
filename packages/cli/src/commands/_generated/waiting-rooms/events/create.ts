import operation from "../../_operations/waiting-rooms/events/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/waiting-rooms.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 waiting-rooms events create <waiting-room-id>\n\nOnly available for the Waiting Room Advanced subscription. Creates an event for a waiting room. An event takes place during a specified period of time, temporarily changing the behavior of a waiting room. While the event is active, some of the properties in the event's configuration may either override or inherit from the waiting room's configuration. Note that events cannot overlap with each other, so only one event can be active at a time."
			)
			.positional("waiting-room-id", {
				type: "string",
				description: "Waiting room ID",
				demandOption: true,
			}),
		{
			"custom-page-html": {
				type: "string",
				description:
					"If set, the event will override the waiting room's `custom_page_html` property while it is active. If null, the event will inherit it.",
			},
			description: {
				type: "string",
				description:
					"A note that you can use to add more details about the event.",
				defaultDescription: '""',
			},
			"disable-session-renewal": {
				type: "boolean",
				description:
					"If set, the event will override the waiting room's `disable_session_renewal` property while it is active. If null, the event will inherit it.",
			},
			"event-end-time": {
				type: "string",
				description: "An ISO 8601 timestamp that marks the end of the event.",
			},
			"event-start-time": {
				type: "string",
				description:
					"An ISO 8601 timestamp that marks the start of the event. At this time, queued users will be processed with the event's configuration. The start time must be at least one minute before `event_end_time`.",
			},
			name: {
				type: "string",
				description:
					"A unique name to identify the event. Only alphanumeric characters, hyphens and underscores are allowed.",
			},
			"new-users-per-minute": {
				type: "number",
				description:
					"If set, the event will override the waiting room's `new_users_per_minute` property while it is active. If null, the event will inherit it. This can only be set if the event's `total_active_users` property is also set.",
			},
			"prequeue-start-time": {
				type: "string",
				description:
					"An ISO 8601 timestamp that marks when to begin queueing all users before the event starts. The prequeue must start at least five minutes before `event_start_time`.",
			},
			"queueing-method": {
				type: "string",
				description:
					"If set, the event will override the waiting room's `queueing_method` property while it is active. If null, the event will inherit it.",
			},
			"session-duration": {
				type: "number",
				description:
					"If set, the event will override the waiting room's `session_duration` property while it is active. If null, the event will inherit it.",
			},
			"shuffle-at-event-start": {
				type: "boolean",
				description:
					"If enabled, users in the prequeue will be shuffled randomly at the `event_start_time`. Requires that `prequeue_start_time` is not null. This is useful for situations when many users will join the event prequeue at the same time and you want to shuffle them to ensure fairness. Naturally, it makes the most sense to enable this feature when the `queueing_method` during the event respects ordering such as **fifo**, or else the shuffling may be unnecessary.",
				defaultDescription: "false",
			},
			suspended: {
				type: "boolean",
				description:
					"Suspends or allows an event. If set to `true`, the event is ignored and traffic will be handled based on the waiting room configuration.",
				defaultDescription: "false",
			},
			"total-active-users": {
				type: "number",
				description:
					"If set, the event will override the waiting room's `total_active_users` property while it is active. If null, the event will inherit it. This can only be set if the event's `new_users_per_minute` property is also set.",
			},
			"turnstile-action": {
				type: "string",
				description:
					"If set, the event will override the waiting room's `turnstile_action` property while it is active. If null, the event will inherit it.",
				choices: ["log", "infinite_queue"],
			},
			"turnstile-mode": {
				type: "string",
				description:
					"If set, the event will override the waiting room's `turnstile_mode` property while it is active. If null, the event will inherit it.",
				choices: [
					"off",
					"invisible",
					"visible_non_interactive",
					"visible_managed",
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
	)
		.coerce("new-users-per-minute", finiteNumber("--new-users-per-minute"))
		.coerce("session-duration", finiteNumber("--session-duration"))
		.coerce("total-active-users", finiteNumber("--total-active-users"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <waiting-room-id>",
	describe: "Create event",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "waiting-rooms events create",
				classification: {
					safeFlags: [
						"disable-session-renewal",
						"shuffle-at-event-start",
						"suspended",
						"turnstile-action",
						"turnstile-mode",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["event-end-time"] === undefined) {
						argv["event-end-time"] = await promptForRequiredField(
							"event-end-time",
							"An ISO 8601 timestamp that marks the end of the event."
						);
					}
					if (argv["event-start-time"] === undefined) {
						argv["event-start-time"] = await promptForRequiredField(
							"event-start-time",
							"An ISO 8601 timestamp that marks the start of the event. At this time, queued users will be processed with the event's configuration. The start time must be at least one minute before \`event_end_time\`."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"A unique name to identify the event. Only alphanumeric characters, hyphens and underscores are allowed."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf waiting-rooms events create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/waiting_rooms/${argv["waiting-room-id"] == null ? "<waiting-room-id>" : encodeURIComponent(String(argv["waiting-room-id"]))}/events`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"waiting-room-id": String(argv["waiting-room-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										custom_page_html: argv["custom-page-html"],
										description: argv["description"],
										disable_session_renewal: argv["disable-session-renewal"],
										event_end_time: argv["event-end-time"],
										event_start_time: argv["event-start-time"],
										name: argv["name"],
										new_users_per_minute: argv["new-users-per-minute"],
										prequeue_start_time: argv["prequeue-start-time"],
										queueing_method: argv["queueing-method"],
										session_duration: argv["session-duration"],
										shuffle_at_event_start: argv["shuffle-at-event-start"],
										suspended: argv["suspended"],
										total_active_users: argv["total-active-users"],
										turnstile_action: argv["turnstile-action"],
										turnstile_mode: argv["turnstile-mode"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							waiting_room_id: argv["waiting-room-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					custom_page_html: argv["custom-page-html"],
					description: argv["description"],
					disable_session_renewal: argv["disable-session-renewal"],
					event_end_time: argv["event-end-time"],
					event_start_time: argv["event-start-time"],
					name: argv["name"],
					new_users_per_minute: argv["new-users-per-minute"],
					prequeue_start_time: argv["prequeue-start-time"],
					queueing_method: argv["queueing-method"],
					session_duration: argv["session-duration"],
					shuffle_at_event_start: argv["shuffle-at-event-start"],
					suspended: argv["suspended"],
					total_active_users: argv["total-active-users"],
					turnstile_action: argv["turnstile-action"],
					turnstile_mode: argv["turnstile-mode"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						waiting_room_id: argv["waiting-room-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
