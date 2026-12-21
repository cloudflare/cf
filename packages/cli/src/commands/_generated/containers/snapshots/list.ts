import operation from "../../_operations/containers/snapshots/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/containers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 containers snapshots list\n\nLists the account's snapshots in a managed registry, by application and newest first within each. A new snapshot can take up to a minute to appear, and a deleted one to disappear."
		),
		{
			"application-id": {
				type: "string",
				description: "Only list the snapshots of this application.",
			},
			"per-page": {
				type: "number",
				description: "Maximum number of snapshots to return. Defaults to 100.",
			},
			"page-token": {
				type: "string",
				description:
					"Opaque token from a previous response to retrieve the next page.",
			},
			jurisdiction: {
				type: "string",
				description:
					"The jurisdiction of the managed registry to list. Without it, the default managed registry is listed.",
				choices: ["eu", "fedramp", "us"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	).coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List snapshots",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers snapshots list",
				classification: {
					safeFlags: ["jurisdiction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					application_id: argv["application-id"],
					per_page: argv["per-page"],
					page_token: argv["page-token"],
					jurisdiction: argv["jurisdiction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf containers snapshots list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/containers/snapshots`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
