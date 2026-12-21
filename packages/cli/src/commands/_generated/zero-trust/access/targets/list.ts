import operation from "../../../_operations/zero-trust/access/targets/list.js";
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
			"$0 zero-trust access targets list\n\nLists and sorts an account's targets. Filters are optional and are ANDed together."
		),
		{
			hostname: { type: "string", description: "Hostname of a target" },
			"hostname-contains": {
				type: "string",
				description: "Partial match to the hostname of a target",
			},
			"virtual-network-id": {
				type: "string",
				description: "Private virtual network identifier of the target",
			},
			"ip-v4": { type: "string", description: "IPv4 address of the target" },
			"ip-v6": { type: "string", description: "IPv6 address of the target" },
			"created-before": {
				type: "string",
				description:
					"Date and time at which the target was created before (inclusive)",
			},
			"created-after": {
				type: "string",
				description:
					"Date and time at which the target was created after (inclusive)",
			},
			"modified-before": {
				type: "string",
				description:
					"Date and time at which the target was modified before (inclusive)",
			},
			"modified-after": {
				type: "string",
				description:
					"Date and time at which the target was modified after (inclusive)",
			},
			ips: {
				type: "string",
				array: true,
				description:
					"Filters for targets that have any of the following IP addresses. Specify\n`ips` multiple times in query parameter to build list of candidates.",
			},
			"target-ids": {
				type: "string",
				array: true,
				description:
					"Filters for targets that have any of the following UUIDs. Specify\n`target_ids` multiple times in query parameter to build list of\ncandidates.",
			},
			"ip-like": {
				type: "string",
				description:
					"Filters for targets whose IP addresses look like the specified string.\nSupports `*` as a wildcard character",
			},
			"ipv4-start": {
				type: "string",
				description:
					"Defines an IPv4 filter range's starting value (inclusive). Requires\n`ipv4_end` to be specified as well.",
			},
			"ipv4-end": {
				type: "string",
				description:
					"Defines an IPv4 filter range's ending value (inclusive). Requires\n`ipv4_start` to be specified as well.",
			},
			"ipv6-start": {
				type: "string",
				description:
					"Defines an IPv6 filter range's starting value (inclusive). Requires\n`ipv6_end` to be specified as well.",
			},
			"ipv6-end": {
				type: "string",
				description:
					"Defines an IPv6 filter range's ending value (inclusive). Requires\n`ipv6_start` to be specified as well.",
			},
			tag: {
				type: "string",
				array: true,
				description:
					"Filter by tag key:value pairs. Multiple `tag` params are AND'd.\nFormat: `tag=key:value` (e.g., `tag=environment:production`).\nKey and value must both be non-empty; `tag=:value` and `tag=key:` return 400.",
			},
			"target-type": {
				type: "string",
				description:
					"Filters by target type: `ip`, `hostname`, or `all` (the default).",
				choices: ["ip", "hostname", "all"],
			},
			"hostname-suffix": {
				type: "string",
				description:
					"Filters for targets whose hostname is this name or one of its\nsubdomains, on label boundaries (`acme.com` matches `acme.com` and\n`ssh.acme.com`, not `notacme.com`). Matches the hostnames of hostname\ntargets and the hostname labels of IP targets; combine it with\n`target_type=hostname` to list only hostname targets.",
			},
			page: {
				type: "number",
				description: "Current page in the response",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Max amount of entries returned per page",
				defaultDescription: "1000",
			},
			order: {
				type: "string",
				description: "The field to sort by.",
				choices: ["hostname", "created_at"],
			},
			direction: {
				type: "string",
				description: "The sorting direction.",
				choices: ["asc", "desc"],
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
	describe: "List all targets",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access targets list",
				classification: {
					safeFlags: ["target-type", "order", "direction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					hostname: argv["hostname"],
					hostname_contains: argv["hostname-contains"],
					virtual_network_id: argv["virtual-network-id"],
					ip_v4: argv["ip-v4"],
					ip_v6: argv["ip-v6"],
					created_before: argv["created-before"],
					created_after: argv["created-after"],
					modified_before: argv["modified-before"],
					modified_after: argv["modified-after"],
					ips: argv["ips"],
					target_ids: argv["target-ids"],
					ip_like: argv["ip-like"],
					ipv4_start: argv["ipv4-start"],
					ipv4_end: argv["ipv4-end"],
					ipv6_start: argv["ipv6-start"],
					ipv6_end: argv["ipv6-end"],
					tag: argv["tag"],
					target_type: argv["target-type"],
					hostname_suffix: argv["hostname-suffix"],
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access targets list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/infrastructure/targets`,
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
