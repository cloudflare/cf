import operation from "../../_operations/organizations/invites/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/organizations.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredEnumField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organizations invites update <member-code>\n\nAccept or reject an invitation to a specific organization. The credential must belong to the invited user. No additional API token permission is required."
			)
			.positional("member-code", {
				type: "string",
				description: "The invitation code to accept or reject.",
				demandOption: true,
			}),
		{
			"organization-id": {
				type: "string",
				description:
					"The ID of the organization associated with the invitation.",
				demandOption: true,
			},
			status: {
				type: "string",
				description: "The status field",
				choices: ["accept", "reject"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). The invitation action. Use `accept` to join the organization or `reject` to decline the invitation.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <member-code>",
	describe: "Handle organization invite",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations invites update",
				classification: {
					safeFlags: ["status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["status"] === undefined) {
						argv["status"] = await promptForRequiredEnumField(
							"status",
							"The status field",
							["accept", "reject"] as const
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf organizations invites update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"organization-id": String(argv["organization-id"] ?? ""),
								"member-code": String(argv["member-code"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								organization_id: argv["organization-id"],
								member_code: argv["member-code"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
							member_code: argv["member-code"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					status: argv["status"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organizations invites update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
							"member-code": String(argv["member-code"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
							member_code: argv["member-code"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						organization_id: argv["organization-id"],
						member_code: argv["member-code"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
