import operation from "../../../_operations/builds/repos/config-autofill/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/builds.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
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
				"$0 builds repos config-autofill get <repo-id>\n\nAnalyze repository for automatic configuration detection"
			)
			.positional("repo-id", {
				type: "string",
				description: "Provider-specific repository identifier.",
				demandOption: true,
			}),
		{
			"provider-type": {
				type: "string",
				description: "SCM provider type",
				demandOption: true,
			},
			"provider-account-id": {
				type: "string",
				description:
					"Provider-specific identifier of the account or namespace that owns the repository.",
				demandOption: true,
			},
			branch: {
				type: "string",
				description: "Git branch name.",
				demandOption: true,
			},
			"root-directory": {
				type: "string",
				description:
					"Repository directory in which build and deploy commands run.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <repo-id>",
	describe: "Get repository configuration autofill",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "builds repos config-autofill get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					branch: argv["branch"],
					root_directory: argv["root-directory"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf builds repos config-autofill get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							"provider-type": String(argv["provider-type"] ?? ""),
							"provider-account-id": String(argv["provider-account-id"] ?? ""),
							"repo-id": String(argv["repo-id"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							provider_type: argv["provider-type"],
							provider_account_id: argv["provider-account-id"],
							repo_id: argv["repo-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						provider_type: argv["provider-type"],
						provider_account_id: argv["provider-account-id"],
						repo_id: argv["repo-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
