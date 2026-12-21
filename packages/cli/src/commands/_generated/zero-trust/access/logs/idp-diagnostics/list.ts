import operation from "../../../../_operations/zero-trust/access/logs/idp-diagnostics/list.js";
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
			"$0 zero-trust access logs idp-diagnostics list\n\nLists captured authentication attempts from the last 30 days, newest first. Requires permission to list identity providers in this account. Results include only providers the caller can read. All supplied filters must match. The public endpoint does not support protocol filtering or return the protocol. It rejects the `until` parameter."
		),
		{
			"idp-id": {
				type: "string",
				description:
					"Filter by a single identity provider UUID. Specify at most once.",
			},
			"ray-id": {
				type: "string",
				description: "Filter by the Cloudflare Ray ID. Specify at most once.",
			},
			"user-email": {
				type: "string",
				description: "Filter by the user's email address.",
			},
			env: {
				type: "string",
				description: "Filter by the authentication environment.",
				choices: ["test", "prod"],
			},
			outcome: {
				type: "string",
				description: "Filter by the authentication outcome.",
				choices: ["success", "failed", "degraded"],
			},
			since: {
				type: "string",
				description:
					"Lower time bound in Unix seconds or RFC 3339 format. Cannot extend the 30-day window.",
			},
			page: {
				type: "number",
				description: "Page number of results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of sessions per page.",
				defaultDescription: "20",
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
	describe: "List Access identity provider diagnostic sessions",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access logs idp-diagnostics list",
				classification: {
					safeFlags: ["env", "outcome", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					idp_id: argv["idp-id"],
					ray_id: argv["ray-id"],
					user_email: argv["user-email"],
					env: argv["env"],
					outcome: argv["outcome"],
					since: argv["since"],
					page: argv["page"],
					per_page: argv["per-page"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access logs idp-diagnostics list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/logs/idp_diagnostics`,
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
