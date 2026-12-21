import operation from "../../../_operations/zero-trust/dex/isps/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/zero-trust.ts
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
			"$0 zero-trust dex isps list\n\nList ISP information observed for a specific device during traceroute tests."
		),
		{
			"device-id": {
				type: "string",
				description: "Device-specific ID, given as UUID.",
				demandOption: true,
			},
			page: {
				type: "number",
				description:
					"Page number of paginated results. Mutually exclusive with cursor.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of items per page",
				demandOption: true,
			},
			cursor: {
				type: "string",
				description:
					"Cursor for cursor-based pagination. Mutually exclusive with page.",
			},
			"sort-by": {
				type: "string",
				description: "The field to sort results by.",
				choices: ["time_start"],
				defaultDescription: '"time_start"',
			},
			"sort-order": {
				type: "string",
				description: "The order to sort results.",
				choices: ["ASC", "DESC"],
				defaultDescription: '"DESC"',
			},
			from: {
				type: "string",
				description: "Start time for the query in ISO 8601 format.",
			},
			to: {
				type: "string",
				description: "End time for the query in ISO 8601 format.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List device ISPs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex isps list",
				classification: {
					safeFlags: ["sort-by", "sort-order", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					cursor: argv["cursor"],
					sort_by: argv["sort-by"],
					sort_order: argv["sort-order"],
					from: argv["from"],
					to: argv["to"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust dex isps list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dex/devices/${argv["device-id"] == null ? "<device-id>" : encodeURIComponent(String(argv["device-id"]))}/isps`,
						pathParams: { "device-id": String(argv["device-id"] ?? "") },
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
						device_id: argv["device-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
