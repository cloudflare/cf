import operation from "../_operations/tunnels/list-all.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list-all command
 * @generated from apis/overlays/tunnels.ts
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
			"$0 tunnels list-all\n\nLists and filters all types of Tunnels in an account."
		),
		{
			name: {
				type: "string",
				description: "A user-friendly name for the tunnel.",
			},
			"is-deleted": {
				type: "boolean",
				description:
					"If `true`, only include deleted tunnels. If `false`, exclude deleted tunnels. If empty, all tunnels will be included.",
			},
			"existed-at": {
				type: "string",
				description:
					"If provided, include only resources that were created (and not deleted) before this time. URL encoded.",
			},
			uuid: { type: "string", description: "UUID of the tunnel." },
			"was-active-at": { type: "string", description: "Was active at" },
			"was-inactive-at": { type: "string", description: "Was inactive at" },
			"include-prefix": { type: "string", description: "Include prefix" },
			"exclude-prefix": { type: "string", description: "Exclude prefix" },
			"tun-types": {
				type: "string",
				array: true,
				description: "The types of tunnels to filter by, separated by commas.",
				choices: [
					"cfd_tunnel",
					"warp_connector",
					"warp",
					"magic",
					"ip_sec",
					"gre",
					"cni",
				],
			},
			status: {
				type: "string",
				description:
					"The status of the tunnel. Valid values are `inactive` (tunnel has never been run), `degraded` (tunnel is active and able to serve traffic but in an unhealthy state), `healthy` (tunnel is active and able to serve traffic), or `down` (tunnel can not serve traffic as it has no connections to the Cloudflare Edge).",
				choices: ["inactive", "degraded", "healthy", "down"],
			},
			"per-page": {
				type: "number",
				description: "Number of results to display.",
			},
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("tun-types", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("per-page", finiteNumber("--per-page"))
		.coerce("page", finiteNumber("--page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list-all",
	describe: "List All Tunnels",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tunnels list-all",
				classification: {
					safeFlags: ["is-deleted", "status", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					name: argv["name"],
					is_deleted: argv["is-deleted"],
					existed_at: argv["existed-at"],
					uuid: argv["uuid"],
					was_active_at: argv["was-active-at"],
					was_inactive_at: argv["was-inactive-at"],
					include_prefix: argv["include-prefix"],
					exclude_prefix: argv["exclude-prefix"],
					tun_types: argv["tun-types"],
					status: argv["status"],
					per_page: argv["per-page"],
					page: argv["page"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf tunnels list-all",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/tunnels`,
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
