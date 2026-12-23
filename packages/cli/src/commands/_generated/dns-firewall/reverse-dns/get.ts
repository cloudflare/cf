import operation from "../../_operations/dns-firewall/reverse-dns/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/dns-firewall.ts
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
				"$0 dns-firewall reverse-dns get <dns-firewall-id>\n\nShow reverse DNS configuration (PTR records) for a DNS Firewall cluster"
			)
			.positional("dns-firewall-id", {
				type: "string",
				description: "Identifier.",
				demandOption: true,
			}),
		{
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
	command: "get <dns-firewall-id>",
	describe: "Show DNS Firewall Cluster Reverse DNS",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "dns-firewall reverse-dns get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf dns-firewall reverse-dns get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							"dns-firewall-id": String(argv["dns-firewall-id"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							dns_firewall_id: argv["dns-firewall-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						dns_firewall_id: argv["dns-firewall-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
