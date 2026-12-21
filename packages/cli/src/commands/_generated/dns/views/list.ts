import operation from "../../_operations/dns/views/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/dns.ts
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
		yargs.usage("$0 dns views list\n\nList DNS Internal Views for an Account"),
		{
			name: {
				type: "string",
				description:
					"Exact value of the DNS view name. This is a convenience alias for `name.exact`.",
			},
			"name-exact": {
				type: "string",
				description: "Exact value of the DNS view name.",
			},
			"name-contains": {
				type: "string",
				description: "Substring of the DNS view name.",
			},
			"name-startswith": {
				type: "string",
				description: "Prefix of the DNS view name.",
			},
			"name-endswith": {
				type: "string",
				description: "Suffix of the DNS view name.",
			},
			"zone-id": {
				type: "string",
				description: "A zone ID that exists in the zones list for the view.",
			},
			"zone-name": {
				type: "string",
				description: "A zone name that exists in the zones list for the view.",
			},
			match: {
				type: "string",
				description:
					"Whether to match all search requirements or at least one (any). If set to `all`, acts like a logical AND between filters. If set to `any`, acts like a logical OR instead.",
				choices: ["any", "all"],
				defaultDescription: '"all"',
			},
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of results per page.",
				defaultDescription: "100",
			},
			order: {
				type: "string",
				description: "Field to order DNS views by.",
				choices: ["name", "created_on", "modified_on"],
				defaultDescription: '"name"',
			},
			direction: {
				type: "string",
				description: "Direction to order DNS views in.",
				choices: ["asc", "desc"],
				defaultDescription: '"asc"',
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
	describe: "List Internal DNS Views",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "dns views list",
				classification: {
					safeFlags: ["match", "order", "direction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					name: argv["name"],
					"name.exact": argv["name-exact"],
					"name.contains": argv["name-contains"],
					"name.startswith": argv["name-startswith"],
					"name.endswith": argv["name-endswith"],
					zone_id: argv["zone-id"],
					zone_name: argv["zone-name"],
					match: argv["match"],
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf dns views list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dns_settings/views`,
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
