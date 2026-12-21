import operation from "../../../_operations/zero-trust/dex/devices/list.js";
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
			"$0 zero-trust dex devices list\n\nList details of devices using WARP."
		),
		{
			to: {
				type: "string",
				description:
					"End of the time range to query. Timestamp can be provided in ISO 8601 datetime format or milliseconds since epoch.",
				demandOption: true,
			},
			from: {
				type: "string",
				description:
					"Start of the time range to query. Timestamp can be provided in ISO 8601 datetime format or milliseconds since epoch.",
				demandOption: true,
			},
			page: {
				type: "number",
				description: "Page number of paginated results.",
				demandOption: true,
			},
			"per-page": {
				type: "number",
				description: "Number of results per page.",
				demandOption: true,
			},
			"sort-by": {
				type: "string",
				description: "Dimension to sort results by.",
				choices: [
					"colo",
					"device_id",
					"mode",
					"platform",
					"status",
					"timestamp",
					"version",
				],
				defaultDescription: '"timestamp"',
			},
			colo: { type: "string", description: "Cloudflare colo airport code." },
			"device-id": {
				type: "string",
				description: "Device-specific ID, given as UUID.",
			},
			"device-mode": {
				type: "string",
				description: "The mode under which the WARP client is run.",
			},
			status: { type: "string", description: "Network status." },
			platform: { type: "string", description: "Operating system." },
			"warp-version": { type: "string", description: "WARP client version." },
			source: {
				type: "string",
				description:
					"Source:\n  * `hourly` - device details aggregated hourly, up to 7 days prior\n  * `last_seen` - device details, up to 60 minutes prior. Time windows exceeding 60 minutes will be rejected from June 1st, 2026. Please use 'hourly' or 'raw' instead for longer time ranges.\n  * `raw` - device details, up to 7 days prior",
				choices: ["last_seen", "hourly", "raw"],
				defaultDescription: '"last_seen"',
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
	describe: "List details of devices using WARP.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex devices list",
				classification: {
					safeFlags: ["sort-by", "source", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					to: argv["to"],
					from: argv["from"],
					page: argv["page"],
					per_page: argv["per-page"],
					sort_by: argv["sort-by"],
					colo: argv["colo"],
					device_id: argv["device-id"],
					mode: argv["device-mode"],
					status: argv["status"],
					platform: argv["platform"],
					version: argv["warp-version"],
					source: argv["source"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust dex devices list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dex/fleet-status/devices`,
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
