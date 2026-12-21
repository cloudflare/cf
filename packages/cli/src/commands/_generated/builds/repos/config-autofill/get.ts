import operation from "../../../_operations/builds/repos/config-autofill/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/builds.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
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
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf builds repos config-autofill get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/builds/repos/${argv["provider-type"] == null ? "<provider-type>" : encodeURIComponent(String(argv["provider-type"]))}/${argv["provider-account-id"] == null ? "<provider-account-id>" : encodeURIComponent(String(argv["provider-account-id"]))}/${argv["repo-id"] == null ? "<repo-id>" : encodeURIComponent(String(argv["repo-id"]))}/config_autofill`,
						pathParams: {
							"provider-type": String(argv["provider-type"] ?? ""),
							"provider-account-id": String(argv["provider-account-id"] ?? ""),
							"repo-id": String(argv["repo-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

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
