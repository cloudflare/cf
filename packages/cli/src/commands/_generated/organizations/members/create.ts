import operation from "../../_operations/organizations/members/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/organizations.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				'$0 organizations members create <organization-id>\n\nCreate a membership that grants access to a specific Organization. On HTTP 400, an error with code `1425` can include an optional `errors[].reason` for programmatic handling: - `EMAIL_REQUIRED`: supply an email. - `EMAIL_INVALID`: correct the email address. - `NO_ACTIVE_USER_FOR_EMAIL`: check the address or use one associated with an active Cloudflare user. - `SELF_INVITE`: remove the inviter\'s own address. - `RECIPIENT_NOT_ELIGIBLE`: remove the recipient, or contact Cloudflare Support for help with eligibility. `EMAIL_DUPLICATED_IN_REQUEST` applies only to batch creation. When present, `errors[].source.pointer` identifies the affected request field. For this operation, `/user/email` is relative to the `member` object. Callers must tolerate absent and unfamiliar reasons and use the human-readable `message` for guidance. Example response for an invalid email: ```json { "success": false, "errors": [{ "code": 1425, "message": "Invalid member creation request: Email is not valid: not an email address", "reason": "EMAIL_INVALID", "source": {"pointer": "/user/email"} }], "messages": [], "result": null } ```'
			)
			.positional("organization-id", {
				type: "string",
				description: "The ID of the organization to add a member to.",
				demandOption: true,
			}),
		{
			"member-policies": {
				type: "string",
				description:
					'Custom policies can be supplied only for eligible users. Omitted or null policies use the default organization-scoped policy.\nPolicies supplied for an already-active membership do not replace its existing policies.\nUse `PUT /organizations/{organization_id}/members/{member_id}` to update an existing member\'s policies. Provide as a JSON array of objects or null. Shape: [{"roles": [{...}], "scopes": [{...}], "id"?: string}]. ? marks optional keys.',
			},
			"member-user-email": {
				type: "string",
				description: "The member.user.email field",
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
	command: "create <organization-id>",
	describe: "Create organization member",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations members create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["member-user-email"] === undefined) {
						argv["member-user-email"] = await promptForRequiredField(
							"member-user-email",
							"The member.user.email field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf organizations members create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/members`,
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										member: {
											policies: parseObjectArray(
												argv["member-policies"],
												"member-policies",
												true
											),
											user: {
												email: argv["member-user-email"],
											},
										},
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							organization_id: argv["organization-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					member: {
						policies: parseObjectArray(
							argv["member-policies"],
							"member-policies",
							true
						),
						user: {
							email: argv["member-user-email"],
						},
					},
				});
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
