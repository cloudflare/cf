import operation from "../../_operations/waiting-rooms/rules/create.js";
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
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 waiting-rooms rules create <waiting-room-id>\n\nOnly available for the Waiting Room Advanced subscription. Creates a rule for a waiting room."
			)
			.positional("waiting-room-id", {
				type: "string",
				description: "Waiting room ID",
				demandOption: true,
			}),
		{
			action: {
				type: "string",
				description: "The action to take when the expression matches.",
				choices: ["bypass_waiting_room"],
			},
			description: {
				type: "string",
				description: "The description of the rule.",
				defaultDescription: '""',
			},
			enabled: {
				type: "boolean",
				description: "When set to true, the rule is enabled.",
				defaultDescription: "true",
			},
			expression: {
				type: "string",
				description:
					"Criteria defining when there is a match for the current rule.",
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
	command: "create <waiting-room-id>",
	describe: "Create Waiting Room Rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "waiting-rooms rules create",
				classification: {
					safeFlags: ["action", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["action"] === undefined) {
						argv["action"] = await promptForRequiredEnumField(
							"action",
							"The action to take when the expression matches.",
							["bypass_waiting_room"] as const
						);
					}
					if (argv["expression"] === undefined) {
						argv["expression"] = await promptForRequiredField(
							"expression",
							"Criteria defining when there is a match for the current rule."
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
							command: "cf waiting-rooms rules create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"waiting-room-id": String(argv["waiting-room-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								waiting_room_id: argv["waiting-room-id"],
							}),
						});
						return;
					}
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
					action: argv["action"],
					description: argv["description"],
					enabled: argv["enabled"],
					expression: argv["expression"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf waiting-rooms rules create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"waiting-room-id": String(argv["waiting-room-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							waiting_room_id: argv["waiting-room-id"],
						}),
					});
					return;
				}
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
