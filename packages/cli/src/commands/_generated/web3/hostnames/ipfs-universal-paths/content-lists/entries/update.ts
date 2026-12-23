import operation from "../../../../../_operations/web3/hostnames/ipfs-universal-paths/content-lists/entries/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/web3.ts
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
				"$0 web3 hostnames ipfs-universal-paths content-lists entries update <content-list-entry-identifier>\n\nUpdates an IPFS Universal Path Gateway content list entry."
			)
			.positional("content-list-entry-identifier", {
				type: "string",
				description: "Specify the identifier of the hostname.",
				demandOption: true,
			}),
		{
			identifier: {
				type: "string",
				description: "Specify the identifier of the hostname.",
				demandOption: true,
			},
			content: {
				type: "string",
				description: "Specify the CID or content path of content to block.",
			},
			description: {
				type: "string",
				description:
					"Specify an optional description of the content list entry.",
			},
			type: {
				type: "string",
				description: "Specify the type of content list entry to block.",
				choices: ["cid", "content_path"],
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
	command: "update <content-list-entry-identifier>",
	describe: "Edit IPFS Universal Path Gateway Content List Entry",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command:
					"web3 hostnames ipfs-universal-paths content-lists entries update",
				classification: {
					safeFlags: ["type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["content"] === undefined) {
						argv["content"] = await promptForRequiredField(
							"content",
							"Specify the CID or content path of content to block."
						);
					}
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredEnumField(
							"type",
							"Specify the type of content list entry to block.",
							["cid", "content_path"] as const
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
							command:
								"cf web3 hostnames ipfs-universal-paths content-lists entries update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								identifier: String(argv["identifier"] ?? ""),
								"content-list-entry-identifier": String(
									argv["content-list-entry-identifier"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								identifier: argv["identifier"],
								content_list_entry_identifier:
									argv["content-list-entry-identifier"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							identifier: argv["identifier"],
							content_list_entry_identifier:
								argv["content-list-entry-identifier"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					content: argv["content"],
					description: argv["description"],
					type: argv["type"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command:
							"cf web3 hostnames ipfs-universal-paths content-lists entries update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							identifier: String(argv["identifier"] ?? ""),
							"content-list-entry-identifier": String(
								argv["content-list-entry-identifier"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							identifier: argv["identifier"],
							content_list_entry_identifier:
								argv["content-list-entry-identifier"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						identifier: argv["identifier"],
						content_list_entry_identifier:
							argv["content-list-entry-identifier"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
