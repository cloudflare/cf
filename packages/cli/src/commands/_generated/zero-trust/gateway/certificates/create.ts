import operation from "../../../_operations/zero-trust/gateway/certificates/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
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
			"$0 zero-trust gateway certificates create\n\nCreate a new Zero Trust certificate."
		),
		{
			region: {
				type: "string",
				description:
					"Pin the generated certificate authority's key material to one of the account's selected Data Localization Suite regions. **Important**: This field is only settable during certificate creation. Certificates become immutable after creation - use the `/activate` and `/deactivate` endpoints to manage certificate lifecycle.",
			},
			"validity-period-days": {
				type: "number",
				description:
					"Sets the certificate validity period in days (range: 1-10,950 days / ~30 years). Defaults to 1,825 days (5 years). **Important**: This field is only settable during the certificate creation. Certificates becomes immutable after creation - use the `/activate` and `/deactivate` endpoints to manage certificate lifecycle.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	).coerce("validity-period-days", finiteNumber("--validity-period-days"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create Zero Trust certificate",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust gateway certificates create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf zero-trust gateway certificates create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					region: argv["region"],
					validity_period_days: argv["validity-period-days"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust gateway certificates create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
