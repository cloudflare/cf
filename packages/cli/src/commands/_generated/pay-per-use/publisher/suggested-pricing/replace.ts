import operation from "../../../_operations/pay-per-use/publisher/suggested-pricing/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 pay-per-use publisher suggested-pricing replace\n\nReplaces the publisher's complete ordered suggested-price list. Each row names a content type and unit, either of which may be a known label slug or free text, and may explain custom values with a description. An empty prices list clears all suggestions."
		)
		.option("prices", {
			type: "string",
			description:
				'Complete ordered suggested-price list. An empty list clears all suggestions. Content type and unit pairs must be unique. Provide as a JSON array of objects. Shape: [{"content_type": string, "price_usd_microcents": number, "unit": string, "description"?: string}]. ? marks optional keys.',
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace",
	describe: "Replace pay-per-use publisher suggested pricing",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pay-per-use publisher suggested-pricing replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["prices"] === undefined) {
						throw new Error(
							"--prices is required (or pass --body with this field set)."
						);
					}
				};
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
								command: "cf pay-per-use publisher suggested-pricing replace",
								path: "/accounts/{account_id}/pay-per-use/publisher/suggested-pricing",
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
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					prices: parseObjectArray(argv["prices"], "prices"),
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf pay-per-use publisher suggested-pricing replace",
							path: "/accounts/{account_id}/pay-per-use/publisher/suggested-pricing",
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
