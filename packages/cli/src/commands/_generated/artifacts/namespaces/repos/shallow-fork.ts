import operation from "../../../_operations/artifacts/namespaces/repos/shallow-fork.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * shallow-fork command
 * @generated from apis/overlays/artifacts.ts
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
				"$0 artifacts namespaces repos shallow-fork <name>\n\nCopies the tree of one commit from a source repository in the same account into an existing empty repository as a single parentless commit. Source and target namespaces may have different jurisdictions; copied data is stored in the target namespace’s jurisdiction."
			)
			.positional("name", {
				type: "string",
				description: "Repository name.",
				demandOption: true,
			}),
		{
			namespace: {
				type: "string",
				description: "Artifacts namespace name.",
				demandOption: true,
			},
			commit: {
				type: "string",
				description: "40-character hexadecimal Git commit hash.",
			},
			message: {
				type: "string",
				description:
					"Optional commit message for the parentless commit. Must not contain NUL bytes.",
			},
			"source-name": { type: "string", description: "Source repository name." },
			"source-namespace": {
				type: "string",
				description: "Source Artifacts namespace name.",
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
	command: "shallow-fork <name>",
	describe: "Shallow fork a repository",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "artifacts namespaces repos shallow-fork",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["commit"] === undefined) {
						argv["commit"] = await promptForRequiredField(
							"commit",
							"40-character hexadecimal Git commit hash."
						);
					}
					if (argv["source-name"] === undefined) {
						argv["source-name"] = await promptForRequiredField(
							"source-name",
							"Source repository name."
						);
					}
					if (argv["source-namespace"] === undefined) {
						argv["source-namespace"] = await promptForRequiredField(
							"source-namespace",
							"Source Artifacts namespace name."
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
							command: "cf artifacts namespaces repos shallow-fork",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								namespace: String(argv["namespace"] ?? ""),
								name: String(argv["name"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								namespace: argv["namespace"],
								name: argv["name"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							namespace: argv["namespace"],
							name: argv["name"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					commit: argv["commit"],
					message: argv["message"],
					source: {
						name: argv["source-name"],
						namespace: argv["source-namespace"],
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf artifacts namespaces repos shallow-fork",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							namespace: String(argv["namespace"] ?? ""),
							name: String(argv["name"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							namespace: argv["namespace"],
							name: argv["name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						namespace: argv["namespace"],
						name: argv["name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
