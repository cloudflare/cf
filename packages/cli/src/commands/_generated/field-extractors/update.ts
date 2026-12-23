import operation from "../_operations/field-extractors/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/field-extractors.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 field-extractors update <extractor>\n\nReplaces all custom extraction rules for an extractor type. Omitted rules are deleted."
			)
			.positional("extractor", {
				type: "string",
				description: "Extractor type.",
				demandOption: true,
			}),
		{
			rules: {
				type: "string",
				description:
					'The rules field. Provide as a JSON array of objects. Shape: [{"fields": [{...}], "ref": string, "description"?: string}]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Desired-state replacement of all rules for this extractor type.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <extractor>",
	describe: "Update Field Extractor",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "field-extractors update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["rules"] === undefined) {
						throw new Error(
							"--rules is required (or pass --body with this field set)."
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
							command: "cf field-extractors update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: { extractor: String(argv["extractor"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								extractor: argv["extractor"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							extractor: argv["extractor"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					rules: parseObjectArray(argv["rules"], "rules"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf field-extractors update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: { extractor: String(argv["extractor"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							extractor: argv["extractor"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						extractor: argv["extractor"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
