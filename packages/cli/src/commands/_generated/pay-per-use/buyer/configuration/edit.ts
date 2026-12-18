import operation from "../../../_operations/pay-per-use/buyer/configuration/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 pay-per-use buyer configuration edit\n\nUpdates one or more fields of an existing pay-per-use operator configuration. Re-enabling a disabled operator billed through Stripe requires completed Stripe onboarding, while an operator billed manually does not; an already-enabled operator is not affected by later Stripe status changes. A Cloudflare-verified operator's name cannot be changed, but its default price can."
		)
		.option("default-price-usd-microcents", {
			type: "number",
			description:
				"Default price of one use in microcents. 1 USD = 100,000,000 microcents. Must be a multiple of 100 ($0.000001) between $0.001 and $9,999.999.",
		})
		.coerce(
			"default-price-usd-microcents",
			finiteNumber("--default-price-usd-microcents")
		)
		.option("enabled", { type: "boolean", description: "The enabled field" })
		.option("name", { type: "string", description: "The name field" })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Pay-per-use operator configuration update",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit",
	describe: "Update pay-per-use operator configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pay-per-use buyer configuration edit",
				classification: {
					safeFlags: ["enabled", "dry-run"],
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
						await client.preview(
							operation,
							{ body: bodyData, account_id: accountId },
							{
								command: "cf pay-per-use buyer configuration edit",
								path: "/accounts/{account_id}/pay-per-use/buyer/configuration",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					default_price_usd_microcents: argv["default-price-usd-microcents"],
					enabled: argv["enabled"],
					name: argv["name"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf pay-per-use buyer configuration edit",
							path: "/accounts/{account_id}/pay-per-use/buyer/configuration",
							pathParams: {},
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
