import operation from "../../_operations/organizations/members/bulk-create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-create command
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
		yargs.usage(
			'$0 organizations members bulk-create\n\nCreate multiple memberships in one organization. On HTTP 400, an error with code `1425` can include an optional `errors[].reason` for programmatic handling: - `EMAIL_REQUIRED`: supply an email. - `EMAIL_INVALID`: correct the email address. - `EMAIL_DUPLICATED_IN_REQUEST`: the same email string appears more than once (case-sensitive); remove the repeated entry. - `NO_ACTIVE_USER_FOR_EMAIL`: check the address or use one associated with an active Cloudflare user. - `SELF_INVITE`: remove the inviter\'s own address. - `RECIPIENT_NOT_ELIGIBLE`: remove the recipient, or contact Cloudflare Support for help with eligibility. When present, `errors[].source.pointer` identifies the affected request field. `/members/1/user/email`, for example, identifies the second submitted email address. Indices are zero-based. Callers must tolerate absent and unfamiliar reasons and use the human-readable `message` for guidance. If any entry fails validation, no invitations are sent. Correct or remove the indicated entries, then resubmit the batch to invite the remaining users. One rejection can report multiple validation errors: ```json { "success": false, "errors": [ { "code": 1425, "message": "Invalid member creation request: Cannot invite self to organizations", "reason": "SELF_INVITE", "source": {"pointer": "/members/0/user/email"} }, { "code": 1425, "message": "Invalid member creation request: No active user with email address of \\"nobody@example.com\\"", "reason": "NO_ACTIVE_USER_FOR_EMAIL", "source": {"pointer": "/members/1/user/email"} } ], "messages": [], "result": null } ```'
		),
		{
			"organization-id": {
				type: "string",
				description: "The ID of the organization to add members to.",
				demandOption: true,
			},
			members: {
				type: "string",
				description:
					'Omitted or null members are treated as an empty batch. Provide as a JSON array of objects or null. Shape: [{"user": {...}, "policies"?: ([{...}] | null)}]. ? marks optional keys.',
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
	command: "bulk-create",
	describe: "Batch create organization members",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations members bulk-create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf organizations members bulk-create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"organization-id": String(argv["organization-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								organization_id: argv["organization-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					members: parseObjectArray(argv["members"], "members", true),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organizations members bulk-create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						organization_id: argv["organization-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
