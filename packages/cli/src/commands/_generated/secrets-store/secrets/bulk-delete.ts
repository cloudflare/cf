import operation from "../../_operations/secrets-store/secrets/bulk-delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-delete command
 * @generated from apis/overlays/secrets-store.ts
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
		yargs.usage(
			"$0 secrets-store secrets bulk-delete\n\nDeletes one or more secrets."
		),
		{
			"store-id": {
				type: "string",
				description: "Store identifier.",
				demandOption: true,
			},
			ids: {
				type: "string",
				array: true,
				description: "List of secret identifier tags to delete.",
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
				description:
					"Raw JSON request body (bypasses individual flags). Request body for bulk deleting secrets.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "bulk-delete",
	describe: "Delete secrets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "secrets-store secrets bulk-delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["ids"] === undefined) {
						throw new Error(
							"--ids is required (or pass --body with this field set)."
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
							command: "cf secrets-store secrets bulk-delete",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "DELETE",
							pathParams: { "store-id": String(argv["store-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								store_id: argv["store-id"],
							}),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `This operation permanently deletes the specified secrets and cannot be undone.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Deleting`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							store_id: argv["store-id"],
						})
					);
					formatOutput(result, { successLabel: `Deleted` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					ids: argv["ids"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf secrets-store secrets bulk-delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "DELETE",
						pathParams: { "store-id": String(argv["store-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							store_id: argv["store-id"],
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation permanently deletes the specified secrets and cannot be undone.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						store_id: argv["store-id"],
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
