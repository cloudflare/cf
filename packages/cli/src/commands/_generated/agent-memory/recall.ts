import operation from "../_operations/agent-memory/recall.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * recall command
 * @generated from apis/overlays/agent-memory.ts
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
				"$0 agent-memory recall <profile-name>\n\nRetrieves memories relevant to the query and returns a synthesized answer."
			)
			.positional("profile-name", {
				type: "string",
				description: "Profile name.",
				demandOption: true,
			}),
		{
			"namespace-name": {
				type: "string",
				description: "Namespace name.",
				demandOption: true,
			},
			query: {
				type: "string",
				description: "Natural-language query to match against stored memories.",
			},
			"reference-date": {
				type: "string",
				description:
					"Temporal anchor for relative date references in the query.",
			},
			"response-length": {
				type: "string",
				description:
					"Verbosity of the synthesized answer. Defaults to 'medium'.",
				choices: ["short", "medium", "long"],
			},
			"thinking-level": {
				type: "string",
				description: "Recall intensity / search depth. Defaults to 'low'.",
				choices: ["low", "medium", "high"],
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
	command: "recall <profile-name>",
	describe: "Recall memories",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "agent-memory recall",
				classification: {
					safeFlags: ["response-length", "thinking-level", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["query"] === undefined) {
						argv["query"] = await promptForRequiredField(
							"query",
							"Natural-language query to match against stored memories."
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
							command: "cf agent-memory recall",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"namespace-name": String(argv["namespace-name"] ?? ""),
								"profile-name": String(argv["profile-name"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								namespace_name: argv["namespace-name"],
								profile_name: argv["profile-name"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							namespace_name: argv["namespace-name"],
							profile_name: argv["profile-name"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					query: argv["query"],
					referenceDate: argv["reference-date"],
					responseLength: argv["response-length"],
					thinkingLevel: argv["thinking-level"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf agent-memory recall",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"namespace-name": String(argv["namespace-name"] ?? ""),
							"profile-name": String(argv["profile-name"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							namespace_name: argv["namespace-name"],
							profile_name: argv["profile-name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						namespace_name: argv["namespace-name"],
						profile_name: argv["profile-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
