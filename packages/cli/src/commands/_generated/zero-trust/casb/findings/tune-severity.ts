import operation from "../../../_operations/zero-trust/casb/findings/tune-severity.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * tune-severity command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust casb findings tune-severity <finding-id>\n\nUpdate the severity of a Finding. This will update the `severity_override` field on the Finding payload with the new severity value."
			)
			.positional("finding-id", {
				type: "string",
				description:
					"The \`id\` of a finding, as returned in each item of the List posture findings response. It is a base64-encoded identifier.",
				demandOption: true,
			}),
		{
			"new-severity": {
				type: "number",
				description: "The numeric severity value to apply to the finding.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for updating a finding's severity.",
			},
		}
	).coerce("new-severity", finiteNumber("--new-severity"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "tune-severity <finding-id>",
	describe: "Update the severity for a finding",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb findings tune-severity",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["new-severity"] === undefined) {
						throw new Error(
							"--new-severity is required (or pass --body with this field set)."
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
							command: "cf zero-trust casb findings tune-severity",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "finding-id": String(argv["finding-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								finding_id: argv["finding-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							finding_id: argv["finding-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					new_severity: argv["new-severity"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust casb findings tune-severity",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "finding-id": String(argv["finding-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							finding_id: argv["finding-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						finding_id: argv["finding-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
