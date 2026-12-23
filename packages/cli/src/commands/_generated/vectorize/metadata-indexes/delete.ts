import operation from "../../_operations/vectorize/metadata-indexes/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/vectorize.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete, promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 vectorize metadata-indexes delete <index-name>\n\nAllow Vectorize to delete the specified metadata index."
			)
			.positional("index-name", {
				type: "string",
				description: "Index name",
				demandOption: true,
			}),
		{
			"property-name": {
				type: "string",
				description:
					"Specifies the metadata property for which the index must be deleted.",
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
	command: "delete <index-name>",
	describe: "Delete Metadata Index",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "vectorize metadata-indexes delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["property-name"] === undefined) {
						argv["property-name"] = await promptForRequiredField(
							"property-name",
							"Specifies the metadata property for which the index must be deleted."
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
							command: "cf vectorize metadata-indexes delete",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "index-name": String(argv["index-name"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								index_name: argv["index-name"],
							}),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `This operation deletes a metadata index destructively.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Processing`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							index_name: argv["index-name"],
						})
					);
					formatOutput(result, { successLabel: `Done` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					propertyName: argv["property-name"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf vectorize metadata-indexes delete",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "index-name": String(argv["index-name"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							index_name: argv["index-name"],
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation deletes a metadata index destructively.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						index_name: argv["index-name"],
					})
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
