import operation from "../../_operations/cloudforce-one/rules/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage("$0 cloudforce-one rules delete <id>\n\nDelete an existing rule.")
			.positional("id", {
				type: "string",
				description: "The unique identifier for the rule.",
				demandOption: true,
			}),
		{
			"commit-message": {
				type: "string",
				description:
					"Human-readable justification for the deletion. Required for internal-account submissions; optional for customer accounts and automated sync.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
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
	command: "delete <id>",
	describe: "Delete a rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one rules delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							command: "cf cloudforce-one rules delete",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "DELETE",
							pathParams: { id: String(argv["id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								id: argv["id"],
							}),
						});
						return;
					}

					if (!(await confirmDelete({ force: Boolean(argv.force) }))) {
						return;
					}
					const result = await withProgress(`Deleting`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Deleted` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					commit_message: argv["commit-message"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf cloudforce-one rules delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						pathParams: { id: String(argv["id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							id: argv["id"],
						}),
					});
					return;
				}

				if (!(await confirmDelete({ force: Boolean(argv.force) }))) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
