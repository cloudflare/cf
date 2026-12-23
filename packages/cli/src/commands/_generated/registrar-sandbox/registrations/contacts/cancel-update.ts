import operation from "../../../_operations/registrar-sandbox/registrations/contacts/cancel-update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * cancel-update command
 * @generated from apis/overlays/registrar-sandbox.ts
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
				"$0 registrar-sandbox registrations contacts cancel-update <domain-name>\n\nCancels an active contact update workflow while it is awaiting Change of Registrant approval. Send this request without a body. When cancellation finishes, the workflow has `state: failed`, `completed: true`, `context.cor_status: cancelled`, and `error.code: cor_cancelled`. The requested contact changes are not applied. If cancellation is still being finalized, the response is `202 Accepted`. Poll the workflow using the URL in `links.self` of the workflow response."
			)
			.positional("domain-name", {
				type: "string",
				description: "Fully qualified name of the registered domain.",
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
	command: "cancel-update <domain-name>",
	describe: "Cancel Registration Contacts Update",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "registrar-sandbox registrations contacts cancel-update",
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
						command:
							"cf registrar-sandbox registrations contacts cancel-update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "domain-name": String(argv["domain-name"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							domain_name: argv["domain-name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						account_id: accountId,
						domain_name: argv["domain-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
