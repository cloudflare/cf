import operation from "../../_operations/load-balancers/pools/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/load-balancers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage("$0 load-balancers pools list\n\nList configured pools.")
		.option("page", {
			type: "number",
			description:
				"Page number, starting at 1. Defaults to 1 when pagination is requested. Ignored when a nonzero offset is provided. Omit all pagination parameters to return all records.",
		})
		.coerce("page", finiteNumber("--page"))
		.option("per-page", {
			type: "number",
			description:
				"Maximum number of records per page. Must be 1 or a multiple of 5, up to 1000. Defaults to 25 when pagination is requested and neither per_page nor limit is provided. Takes precedence over limit. Omit all pagination parameters to return all records.",
		})
		.coerce("per-page", finiteNumber("--per-page"))
		.option("limit", {
			type: "number",
			description:
				"Alias for per_page. Must be 1 or a multiple of 5, up to 1000. Defaults to 25 when pagination is requested and neither per_page nor limit is provided. Ignored when per_page is provided. Omit all pagination parameters to return all records.",
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("offset", {
			type: "number",
			description:
				"Number of records to skip. Must be zero or a multiple of the effective page size (per_page or limit). Defaults to zero when pagination is requested. A nonzero value takes precedence over page. Omit all pagination parameters to return all records.",
		})
		.coerce("offset", finiteNumber("--offset"))
		.option("monitor", {
			type: "string",
			description:
				"The ID of the Monitor to use for checking the health of origins within this pool.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Pools",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "load-balancers pools list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					limit: argv["limit"],
					offset: argv["offset"],
					monitor: argv["monitor"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf load-balancers pools list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/load_balancers/pools`,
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
