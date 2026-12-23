import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * unsubscribe command
 * @generated from apis/overlays/alerting.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	fetchRawBytes,
	prepareRawRequest,
	writeRawOutput,
} from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 alerting policies email unsubscribe <policy-id>\n\nUnsubscribes an email address from a notification policy."
			)
			.positional("policy-id", {
				type: "string",
				description: "The unique identifier of a notification policy",
				demandOption: true,
			}),
		{
			email: { type: "string", description: "Email", demandOption: true },
			token: { type: "string", description: "Token", demandOption: true },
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
	command: "unsubscribe <policy-id>",
	describe: "Unsubscribe email from a Notification policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "alerting policies email unsubscribe",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					email: argv["email"],
					token: argv["token"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf alerting policies email unsubscribe",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "policy-id": String(argv["policy-id"] ?? "") },
						request: await prepareRawRequest(
							`/accounts/${accountId}/alerting/v3/policies/${encodeURIComponent(String(argv["policy-id"]))}/email/unsubscribe${qs ? "?" + qs : ""}`,
							{
								method: "POST",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
							}
						),
					});
					return;
				}
				const __cfRawBytes = await withProgress(`Creating`, async () =>
					fetchRawBytes(
						`/accounts/${accountId}/alerting/v3/policies/${encodeURIComponent(String(argv["policy-id"]))}/email/unsubscribe${qs ? "?" + qs : ""}`,
						{
							method: "POST",
							local: argv.local === true,
							persistTo: argv.persistTo as string | undefined,
						}
					)
				);
				writeRawOutput(__cfRawBytes.toString("utf-8"));
				return;
			}
		),
};

export default command;
