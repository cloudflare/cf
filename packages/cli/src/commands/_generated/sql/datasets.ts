import operation from "../_operations/sql/datasets.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * datasets command
 * @generated from apis/overlays/sql.ts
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
		yargs.usage(
			"$0 sql datasets\n\nReturns the dataset catalogue for the account in the path. Dataset and column discovery options are identical to the legacy introspection endpoint."
		),
		{
			"include-columns": {
				type: "boolean",
				description:
					"Include column metadata for each returned dataset. Defaults to true when `dataset_name` is supplied, false otherwise.",
			},
			"include-custom-attributes": {
				type: "boolean",
				description:
					"Deprecated. Use `include_attributes` instead.\nInclude a capped set of custom attribute names and types observed during the preceding seven days, as `custom_attributes`. Requires a nonempty dataset_name.",
				deprecated: true,
				defaultDescription: "false",
			},
			"include-attributes": {
				type: "boolean",
				description:
					"Include a capped set of attribute names and types observed during the preceding seven days, as `attributes`. Requires a nonempty dataset_name. Replaces `include_custom_attributes`, which is deprecated.",
				defaultDescription: "false",
			},
			"include-wae": {
				type: "boolean",
				description:
					"Include Workers Analytics Engine datasets, which are discovered from the account's own data. Set to `false` to return only datasets described from the static catalogue, which avoids that lookup.",
				defaultDescription: "true",
			},
			"include-lex": {
				type: "boolean",
				description:
					"Include Log Explorer datasets, which are listed only where the account has them. Set to `false` to return only datasets described from the static catalogue, which avoids that lookup.",
				defaultDescription: "true",
			},
			"dataset-name": {
				type: "string",
				description:
					"Return only the dataset with this exact name. An empty value is treated as if the parameter had been omitted, and does not filter the catalogue. A name that matches no dataset in this deployment's catalogue is rejected with `422`; a dataset that exists but is not describable here is rejected identically, so the two cases cannot be told apart.\n\nA Workers Analytics Engine dataset is named in full, as `events.analyticsEngine.<dataset_name>`; the namespace on its own returns every such dataset the account has. A `dataset_name` the account does not have is rejected with `422` like any other unknown name.",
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
	command: "datasets",
	describe: "List available analytics datasets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "sql datasets",
				classification: {
					safeFlags: [
						"include-columns",
						"include-custom-attributes",
						"include-attributes",
						"include-wae",
						"include-lex",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					include_columns: argv["include-columns"],
					include_custom_attributes: argv["include-custom-attributes"],
					include_attributes: argv["include-attributes"],
					include_wae: argv["include-wae"],
					include_lex: argv["include-lex"],
					dataset_name: argv["dataset-name"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf sql datasets",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/analytics/sql/introspection`,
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
