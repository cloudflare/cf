import operation from "../../../_operations/zero-trust/gateway/profiles/list.js";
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
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust gateway profiles list\n\nList the Zero Trust Gateway profiles the caller can read in an account. Returns all matching profiles in a single response."
		),
		{
			filter: {
				type: "string",
				array: true,
				description:
					"Filter the returned profiles by one or more `field:value` pairs.\nRepeat the parameter to apply multiple filters; they are combined with\nlogical AND (a profile must satisfy every filter to be returned).\n\nSupported fields and their matching behaviour:\n  * `name` — case-insensitive substring match on the profile name.\n  * `id` — substring match on the profile ID (UUID), with or without dashes.\n  * `section` — exact match on the profile section. The value must be one of\n    `traffic`, `identity`, or `device_posture`; any other value returns `400`.\n  * `expression` — case-insensitive substring match on the profile expression.\n\nEach entry must match one of the per-field patterns below: the field must be\none of `name`, `id`, `section`, or `expression`; all accept a free-form value\n(`section` values are validated server-side against the known sections).\n\nLimits: each filter value may be at most **1024 bytes**, and at most **32**\nfilter clauses may be supplied per request. Exceeding either limit returns `400`.",
			},
			search: {
				type: "string",
				description:
					"Case-insensitive substring match on the profile name or description. When\ncombined with `filter`, both must match (logical AND).\n\nThe search value may be at most **1024 bytes**; exceeding this limit returns `400`.",
			},
			"order-by": {
				type: "string",
				description:
					"Field to sort the returned profiles by. When omitted, results are ordered by\n`name` in ascending order. Supported values:\n  * `name` — sort alphabetically by profile name.\n  * `created_at` — sort by creation time; defaults to descending unless `direction` is set.\n  * `updated_at` — sort by last-modified time; defaults to descending unless `direction` is set.",
				choices: ["name", "created_at", "updated_at"],
			},
			direction: {
				type: "string",
				description:
					"Sort direction. Applies to the field named in `order_by`; when `order_by`\nis omitted it applies to the default `name` ordering. When `direction` is\nomitted the default is field-specific: `created_at` and `updated_at`\ndefault to descending (newest first); `name` defaults to ascending.\n  * `asc` — ascending.\n  * `desc` — descending.",
				choices: ["asc", "desc"],
			},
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
	command: "list",
	describe: "List Zero Trust Gateway profiles",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust gateway profiles list",
				classification: {
					safeFlags: ["order-by", "direction", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					filter: argv["filter"],
					search: argv["search"],
					order_by: argv["order-by"],
					direction: argv["direction"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust gateway profiles list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/gateway/profiles`,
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
