import operation from "../../../_operations/images/import/sources/pre-check.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * pre-check command
 * @generated from apis/overlays/images.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 images import sources pre-check\n\nCheck S3 credentials without saving a source."
		),
		{
			account: {
				type: "string",
				description:
					"Account identifier for the bucket (required for R2 vendor).",
			},
			bucket: {
				type: "string",
				description: "The name of the storage bucket.",
			},
			region: {
				type: "string",
				description: "The region hint for the bucket (S3 only).",
			},
			secret: {
				type: "string",
				description:
					'Storage credentials for accessing the bucket. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			vendor: {
				type: "string",
				description: "The cloud storage vendor of the source bucket.",
				choices: ["s3", "r2"],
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
	command: "pre-check",
	describe: "Precheck source connectivity",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "images import sources pre-check",
				classification: {
					safeFlags: ["vendor", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["bucket"] === undefined) {
						argv["bucket"] = await promptForRequiredField(
							"bucket",
							"The name of the storage bucket."
						);
					}
					if (argv["secret"] === undefined) {
						throw new Error(
							"--secret is required (or pass --body with this field set)."
						);
					}
					if (argv["vendor"] === undefined) {
						argv["vendor"] = await promptForRequiredEnumField(
							"vendor",
							"The cloud storage vendor of the source bucket.",
							["s3", "r2"] as const
						);
					}
				};
				const parsedBody =
					argv.body !== undefined
						? parseBody(argv.body, [{ path: ["secret"], flag: "secret" }])
						: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf images import sources pre-check",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						account: argv["account"],
						bucket: argv["bucket"],
						region: argv["region"],
						secret: parseJsonMap(argv["secret"], "secret", true),
						vendor: argv["vendor"],
					},
					[["secret"]]
				);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf images import sources pre-check",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
