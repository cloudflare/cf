import operation from "../../../../_operations/zero-trust/dex/overview/tests/list.js";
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
			"$0 zero-trust dex overview tests list\n\nList DEX tests with overview metrics."
		),
		{
			colo: {
				type: "string",
				description:
					"Optionally filter result stats to a Cloudflare colo. Cannot be used in combination with deviceId param.",
			},
			"test-name": {
				type: "string",
				description: "Optionally filter results by test name.",
			},
			"device-id": {
				type: "string",
				array: true,
				description:
					"Optionally filter result stats to a specific device(s). Cannot be used in combination with colo param.",
			},
			"registration-id": {
				type: "string",
				description:
					"Optionally filter results to a specific device registration. Must be used in combination with a single deviceId.",
			},
			page: {
				type: "number",
				description: "Page number of paginated results",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of items per page",
				defaultDescription: "10",
			},
			kind: {
				type: "string",
				description: "Filter by test type.",
				choices: ["http", "traceroute"],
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
	describe: "List DEX test analytics",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex overview tests list",
				classification: {
					safeFlags: ["kind", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					colo: argv["colo"],
					testName: argv["test-name"],
					deviceId: argv["device-id"],
					registration_id: argv["registration-id"],
					page: argv["page"],
					per_page: argv["per-page"],
					kind: argv["kind"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust dex overview tests list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/dex/tests/overview`,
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
