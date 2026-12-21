import operation from "../../../../_operations/zero-trust/devices/posture/checks/list.js";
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
			"$0 zero-trust devices posture checks list\n\nLists the current posture check results of a device."
		),
		{
			"device-id": {
				type: "string",
				description: "Device ID.",
				demandOption: true,
			},
			"posture-category": {
				type: "string",
				description:
					"Category of posture rules to return. `client` returns WARP client checks, `integration` returns third-party service provider integration checks.",
				choices: ["client", "integration"],
				defaultDescription: '"client"',
			},
			platform: {
				type: "boolean",
				description:
					"When `true`, omits rules whose `match` platforms do not include the device's platform. Has no effect when `enrich` is `false`.",
				defaultDescription: "false",
			},
			enrich: {
				type: "boolean",
				description:
					"When `false`, skips the Access and Gateway policy lookups: items omit `access` and `gateway`, and `platform` has no effect.",
				defaultDescription: "true",
			},
			page: {
				type: "number",
				description: "The page number of the response.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description:
					"The maximum number of posture checks to return in a single response.",
				defaultDescription: "10",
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
	describe: "List posture checks for a device",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust devices posture checks list",
				classification: {
					safeFlags: ["posture-category", "platform", "enrich", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					posture_category: argv["posture-category"],
					platform: argv["platform"],
					enrich: argv["enrich"],
					page: argv["page"],
					per_page: argv["per-page"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust devices posture checks list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/devices/physical-devices/${argv["device-id"] == null ? "<device-id>" : encodeURIComponent(String(argv["device-id"]))}/posture/check`,
						pathParams: { "device-id": String(argv["device-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						device_id: argv["device-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
