import operation from "../../../../../_operations/zero-trust/dex/overview/tests/unique-devices/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/zero-trust.ts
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
			"$0 zero-trust dex overview tests unique-devices get\n\nReturns unique count of devices that have run synthetic application monitoring tests in the past 7 days."
		)
		.option("test-name", {
			type: "string",
			description: "Optionally filter results by test name.",
		})
		.option("device-id", {
			type: "string",
			array: true,
			description:
				"Optionally filter result stats to a specific device(s). Cannot be used in combination with colo param.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get",
	describe: "Get count of devices targeted",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex overview tests unique-devices get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					testName: argv["test-name"],
					deviceId: argv["device-id"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ account_id: accountId, ...queryParams },
						{
							command: "cf zero-trust dex overview tests unique-devices get",
							path: "/accounts/{account_id}/dex/tests/unique-devices",
							pathParams: {},
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
