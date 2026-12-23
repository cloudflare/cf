import operation from "../../_operations/organizations/members/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/organizations.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organizations members replace <member-id>\n\nReplace an active organization member's policies. **Access Control:** Availability depends on the organization's capabilities. Organization Roles must be available for the member, and actors cannot update their own membership."
			)
			.positional("member-id", {
				type: "string",
				description: "The ID of the organization membership to update.",
				demandOption: true,
			}),
		{
			"organization-id": {
				type: "string",
				description: "The ID of the organization containing the membership.",
				demandOption: true,
			},
			policies: {
				type: "string",
				description:
					'The complete desired policy assignment. An empty array removes every policy. Provide as a JSON array of objects. Shape: [{"roles": [{...}], "scopes": [{...}], "id"?: string}]. ? marks optional keys.',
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
	command: "replace <member-id>",
	describe: "Replace organization member policies",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations members replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["policies"] === undefined) {
						throw new Error(
							"--policies is required (or pass --body with this field set)."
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
							command: "cf organizations members replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"organization-id": String(argv["organization-id"] ?? ""),
								"member-id": String(argv["member-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								organization_id: argv["organization-id"],
								member_id: argv["member-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
							member_id: argv["member-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					policies: parseObjectArray(argv["policies"], "policies"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organizations members replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
							"member-id": String(argv["member-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
							member_id: argv["member-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						organization_id: argv["organization-id"],
						member_id: argv["member-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
