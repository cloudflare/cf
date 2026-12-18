import operation from "../../_operations/botnet-feed/asn/full-report.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * full-report command
 * @generated from apis/overlays/botnet-feed.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 botnet-feed asn full-report <asn-id>\n\nGets all the data the botnet threat feed tracking database has for a given ASN registered to user account."
		)
		.positional("asn-id", {
			type: "string",
			description: "Asn ID",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "full-report <asn-id>",
	describe: "Get full report",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "botnet-feed asn full-report",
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
					await client.preview(
						operation,
						{ account_id: accountId, asn_id: argv["asn-id"] },
						{
							command: "cf botnet-feed asn full-report",
							path: "/accounts/{account_id}/botnet_feed/asn/{asn_id}/full_report",
							pathParams: { asn_id: "asn-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						asn_id: argv["asn-id"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
