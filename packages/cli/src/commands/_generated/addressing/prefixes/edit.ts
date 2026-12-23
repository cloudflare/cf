import operation from "../../_operations/addressing/prefixes/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/addressing.ts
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
				"$0 addressing prefixes edit <prefix-id>\n\nModify the description for a prefix owned by the account."
			)
			.positional("prefix-id", {
				type: "string",
				description: "Identifier of an IP Prefix.",
				demandOption: true,
			}),
		{
			description: {
				type: "string",
				description: "Description of the prefix.",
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
	command: "edit <prefix-id>",
	describe: "Update Prefix Description",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "addressing prefixes edit",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["description"] === undefined) {
						argv["description"] = await promptForRequiredField(
							"description",
							"Description of the prefix."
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
							command: "cf addressing prefixes edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: { "prefix-id": String(argv["prefix-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								prefix_id: argv["prefix-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							prefix_id: argv["prefix-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf addressing prefixes edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: { "prefix-id": String(argv["prefix-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							prefix_id: argv["prefix-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						prefix_id: argv["prefix-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
