import operation from "../../../_operations/stream/live-inputs/outputs/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/stream.ts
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
				"$0 stream live-inputs outputs create <live-input-identifier>\n\nCreates a new output that can be used to simulcast or restream live video to other RTMP or SRT destinations. Outputs are always linked to a specific live input — one live input can have many outputs."
			)
			.positional("live-input-identifier", {
				type: "string",
				description: "A unique identifier for a live input.",
				demandOption: true,
			}),
		{
			enabled: {
				type: "boolean",
				description:
					"When enabled, live video streamed to the associated live input will be sent to the output URL. When disabled, live video will not be sent to the output URL, even when streaming to the associated live input. Use this to control precisely when you start and stop simulcasting to specific destinations like YouTube and Twitch.",
				defaultDescription: "true",
			},
			"stream-key": {
				type: "string",
				description:
					"The streamKey used to authenticate against an output's target.",
			},
			url: {
				type: "string",
				description: "The URL an output uses to restream.",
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
	command: "create <live-input-identifier>",
	describe: "Create a new output, connected to a live input",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream live-inputs outputs create",
				classification: {
					safeFlags: ["enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["stream-key"] === undefined) {
						argv["stream-key"] = await promptForRequiredField(
							"stream-key",
							"The streamKey used to authenticate against an output's target.",
							{ kind: "secret" }
						);
					}
					if (argv["url"] === undefined) {
						argv["url"] = await promptForRequiredField(
							"url",
							"The URL an output uses to restream.",
							{ kind: "secret" }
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
							command: "cf stream live-inputs outputs create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"live-input-identifier": String(
									argv["live-input-identifier"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								live_input_identifier: argv["live-input-identifier"],
							}),
							sensitiveBodyPaths: [["streamKey"], ["url"]],
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							live_input_identifier: argv["live-input-identifier"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					streamKey: argv["stream-key"],
					url: argv["url"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf stream live-inputs outputs create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"live-input-identifier": String(
								argv["live-input-identifier"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							live_input_identifier: argv["live-input-identifier"],
						}),
						sensitiveBodyPaths: [["streamKey"], ["url"]],
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						live_input_identifier: argv["live-input-identifier"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
