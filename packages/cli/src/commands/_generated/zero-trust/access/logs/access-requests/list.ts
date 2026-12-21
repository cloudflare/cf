import operation from "../../../../_operations/zero-trust/access/logs/access-requests/list.js";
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
			"$0 zero-trust access logs access-requests list\n\nGets a list of Access authentication audit logs for an account."
		),
		{
			limit: {
				type: "number",
				description: "The maximum number of log entries to retrieve.",
				defaultDescription: "25",
			},
			direction: {
				type: "string",
				description: "The chronological sorting order for the logs.",
				choices: ["desc", "asc"],
				defaultDescription: '"desc"',
			},
			since: {
				type: "string",
				description: "The earliest event timestamp to query.",
			},
			until: {
				type: "string",
				description: "The latest event timestamp to query.",
			},
			page: {
				type: "number",
				description: "Page number of results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of results per page.",
				defaultDescription: "25",
			},
			email: {
				type: "string",
				description:
					"Filter by user email. Match mode is controlled by `emailOp` (preferred) or the legacy `email_exact` flag.\n- Default (no `emailOp`, `email_exact=false` or unset): substring match — `email=@example.com` returns all events with that domain.\n- Exact match: set `emailOp=eq` (preferred) or `email_exact=true` — e.g. `email=user@example.com&email_exact=true` returns only that user.\n- Explicit substring match: set `emailOp=contains` (without `email_exact=true`). When both are set, `email_exact=true` takes precedence and the match is exact.\n- Exclusion: set `emailOp=neq`. With `email_exact=true` this is an exact-value exclusion; without it, a fuzzy substring exclusion.",
			},
			"email-exact": {
				type: "boolean",
				description:
					"When true, `email` is matched exactly instead of substring matching.",
				defaultDescription: "false",
			},
			"user-id": {
				type: "string",
				description:
					"Deprecated. Accepted for backward compatibility but no longer applied\nas a filter. Use `email` instead.",
				deprecated: true,
			},
			"allowed-op": {
				type: "string",
				description: "Operator for the `allowed` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"country-code-op": {
				type: "string",
				description: "Operator for the `country_code` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"app-type-op": {
				type: "string",
				description: "Operator for the `app_type` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"app-uid-op": {
				type: "string",
				description: "Operator for the `app_uid` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"ray-id-op": {
				type: "string",
				description: "Operator for the `ray_id` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"email-op": {
				type: "string",
				description:
					"Operator for the `email` filter.\n`contains` performs a substring (case-sensitive) match. When `email_exact=true`\nis also set, `email_exact` takes precedence and `contains` is ignored.",
				choices: ["eq", "neq", "contains"],
				defaultDescription: '"eq"',
			},
			"idp-op": {
				type: "string",
				description: "Operator for the `idp` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"non-identity-op": {
				type: "string",
				description: "Operator for the `non_identity` filter.",
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			"user-id-op": {
				type: "string",
				description:
					"Deprecated. Accepted for backward compatibility but no longer applied\nas a filter (the `user_id` parameter is itself deprecated).",
				deprecated: true,
				choices: ["eq", "neq"],
				defaultDescription: '"eq"',
			},
			fields: {
				type: "string",
				description:
					"Comma-separated list of fields to include in the response.\nWhen omitted, all fields are returned.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("limit", finiteNumber("--limit"))
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "Get Access authentication logs",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access logs access-requests list",
				classification: {
					safeFlags: [
						"direction",
						"email-exact",
						"allowed-op",
						"country-code-op",
						"app-type-op",
						"app-uid-op",
						"ray-id-op",
						"email-op",
						"idp-op",
						"non-identity-op",
						"user-id-op",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					limit: argv["limit"],
					direction: argv["direction"],
					since: argv["since"],
					until: argv["until"],
					page: argv["page"],
					per_page: argv["per-page"],
					email: argv["email"],
					email_exact: argv["email-exact"],
					user_id: argv["user-id"],
					allowedOp: argv["allowed-op"],
					country_codeOp: argv["country-code-op"],
					app_typeOp: argv["app-type-op"],
					app_uidOp: argv["app-uid-op"],
					ray_idOp: argv["ray-id-op"],
					emailOp: argv["email-op"],
					idpOp: argv["idp-op"],
					non_identityOp: argv["non-identity-op"],
					user_idOp: argv["user-id-op"],
					fields: argv["fields"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access logs access-requests list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/logs/access_requests`,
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
