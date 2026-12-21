import operation from "../_operations/organizations/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/organizations.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 organizations create\n\nCreate a new organization for a user. Sub-organization creation availability depends on the organization's capabilities. The optional `profile` object accepts partial profile details; its individual fields are not required. Organization names are limited to 65 UTF-8 bytes. Each profile field is limited to 1,000 UTF-8 bytes, and a non-empty business email must be valid. At least one of business name, address, phone, or email must be non-empty to persist a profile."
		),
		{
			name: {
				type: "string",
				description: "The Organization name, limited to 65 UTF-8 bytes.",
			},
			"parent-id": { type: "string", description: "Organization ID" },
			"profile-business-address": {
				type: "string",
				description: "The profile.business_address field",
			},
			"profile-business-email": {
				type: "string",
				description: "The profile.business_email field",
			},
			"profile-business-name": {
				type: "string",
				description: "The profile.business_name field",
			},
			"profile-business-phone": {
				type: "string",
				description: "The profile.business_phone field",
			},
			"profile-external-metadata": {
				type: "string",
				description: "The profile.external_metadata field",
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
	command: "create",
	describe: "Create organization",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organizations create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The Organization name, limited to 65 UTF-8 bytes."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf organizations create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/organizations`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										name: argv["name"],
										parent: {
											id: argv["parent-id"],
										},
										profile: {
											business_address: argv["profile-business-address"],
											business_email: argv["profile-business-email"],
											business_name: argv["profile-business-name"],
											business_phone: argv["profile-business-phone"],
											external_metadata: argv["profile-external-metadata"],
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
						client.send(operation, { body: bodyData })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					name: argv["name"],
					parent: {
						id: argv["parent-id"],
					},
					profile: {
						business_address: argv["profile-business-address"],
						business_email: argv["profile-business-email"],
						business_name: argv["profile-business-name"],
						business_phone: argv["profile-business-phone"],
						external_metadata: argv["profile-external-metadata"],
					},
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
