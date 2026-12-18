import operation from "../../../_operations/artifacts/namespaces/repos/fork.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * fork command
 * @generated from apis/overlays/artifacts.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 artifacts namespaces repos fork <name>\n\nForks a source repository into a new repository."
		)
		.positional("name", {
			type: "string",
			description: "Repository name.",
			demandOption: true,
		})
		.option("namespace", {
			type: "string",
			description: "Artifacts namespace name.",
			demandOption: true,
		})
		.option("default-branch-only", {
			type: "boolean",
			description: "The default_branch_only field",
		})
		.option("description", {
			type: "string",
			description: "The description field",
		})
		.option("read-only", {
			type: "boolean",
			description: "The read_only field",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "fork <name>",
	describe: "Fork a repository",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "artifacts namespaces repos fork",
				classification: {
					safeFlags: ["default-branch-only", "read-only", "dry-run"],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								namespace: argv["namespace"],
								name: argv["name"],
							},
							{
								command: "cf artifacts namespaces repos fork",
								path: "/accounts/{account_id}/artifacts/namespaces/{namespace}/repos/{name}/fork",
								pathParams: { namespace: "namespace", name: "name" },
							}
						);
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

				// Assemble request body from individual flags
				const bodyData = compactBody({
					default_branch_only: argv["default-branch-only"],
					description: argv["description"],
					read_only: argv["read-only"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							namespace: argv["namespace"],
							name: argv["name"],
						},
						{
							command: "cf artifacts namespaces repos fork",
							path: "/accounts/{account_id}/artifacts/namespaces/{namespace}/repos/{name}/fork",
							pathParams: { namespace: "namespace", name: "name" },
						}
					);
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
