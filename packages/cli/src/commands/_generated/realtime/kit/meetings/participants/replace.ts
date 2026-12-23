import operation from "../../../../_operations/realtime/kit/meetings/participants/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/realtime.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 realtime kit meetings participants replace <participant-id>\n\nReplaces a participant's details for the given meeting and participant ID."
			)
			.positional("participant-id", {
				type: "string",
				description:
					"ID of the participant. You can fetch the participant ID using the add a participant API.",
				demandOption: true,
			}),
		{
			"app-id": {
				type: "string",
				description: "The app identifier tag.",
				demandOption: true,
			},
			"meeting-id": {
				type: "string",
				description:
					"ID of the meeting. You can fetch the meeting ID using the create a meeting API.",
				demandOption: true,
			},
			"custom-participant-id": {
				type: "string",
				description:
					"Unique participant ID accepted by the replace participant API.",
			},
			name: {
				type: "string",
				description: "(Optional) Name of the participant.",
			},
			picture: {
				type: "string",
				description:
					"(Optional) A URL to a picture to be used for the participant.",
			},
			"preset-name": {
				type: "string",
				description: "Name of the preset to apply to this participant.",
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
	command: "replace <participant-id>",
	describe: "Replace a participant's detail",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "realtime kit meetings participants replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["custom-participant-id"] === undefined) {
						argv["custom-participant-id"] = await promptForRequiredField(
							"custom-participant-id",
							"Unique participant ID accepted by the replace participant API."
						);
					}
					if (argv["preset-name"] === undefined) {
						argv["preset-name"] = await promptForRequiredField(
							"preset-name",
							"Name of the preset to apply to this participant."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf realtime kit meetings participants replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"app-id": String(argv["app-id"] ?? ""),
								"meeting-id": String(argv["meeting-id"] ?? ""),
								"participant-id": String(argv["participant-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								app_id: argv["app-id"],
								meeting_id: argv["meeting-id"],
								participant_id: argv["participant-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							meeting_id: argv["meeting-id"],
							participant_id: argv["participant-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					custom_participant_id: argv["custom-participant-id"],
					name: argv["name"],
					picture: argv["picture"],
					preset_name: argv["preset-name"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf realtime kit meetings participants replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"app-id": String(argv["app-id"] ?? ""),
							"meeting-id": String(argv["meeting-id"] ?? ""),
							"participant-id": String(argv["participant-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							meeting_id: argv["meeting-id"],
							participant_id: argv["participant-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						app_id: argv["app-id"],
						meeting_id: argv["meeting-id"],
						participant_id: argv["participant-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
