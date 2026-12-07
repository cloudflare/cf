import operation from "../../_operations/pay-per-use/deals/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 pay-per-use deals create\n\nProposes the requesting buyer's deal with a publisher: up to 20 price agreements and the labels that describe it. Each price agreement says what it prices with labels, such as its content type and its unit, with a suggested_unit of the buyer's own and the description that says what it is, or with both. A buyer that doesn't know what to offer may propose no price agreements, or leave a price empty, and Cloudflare works the prices out with it: the deal stays awaiting_cf until it has price agreements that each have a price and a label, because Cloudflare cannot approve it before then. Labels must be known to Cloudflare, and the terms labels are refused, because they record an acceptance that only Cloudflare sets. A buyer has one open deal per publisher, even one with no prices; a second returns 409. The account needs a pay-per-use operator configuration, but neither side needs to be enabled or Cloudflare verified."
		)
		.option("labels", {
			type: "string",
			array: true,
			description:
				"Labels that describe the deal. Each must be known to Cloudflare and listed once. The terms labels are refused, because they record an acceptance that only Cloudflare sets.",
		})
		.option("prices", {
			type: "string",
			description:
				'0 to 20 price agreements. A deal with none, or with a price left empty, stays awaiting_cf until Cloudflare sets its prices, because Cloudflare cannot approve a deal before its price agreements each have a price and a label. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"description"?: string, "labels"?: [string], "price_usd_microcents"?: (number | null), "suggested_unit"?: string}]. ? marks optional keys.',
		})
		.option("publisher-id", {
			type: "string",
			description: "Identifier of the publisher the deal is proposed to.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Pay-per-use deal",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Propose a pay-per-use deal",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pay-per-use deals create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["publisher-id"] === undefined) {
						argv["publisher-id"] = await promptForRequiredField(
							"publisher-id",
							"Identifier of the publisher the deal is proposed to."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf pay-per-use deals create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/pay-per-use/deals`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										labels: argv["labels"],
										prices: parseObjectArray(argv["prices"], "prices"),
										publisher_id: resolveFileToken(
											argv["publisher-id"] as string | undefined,
											"publisher-id",
											"text"
										),
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					labels: argv["labels"],
					prices: parseObjectArray(argv["prices"], "prices"),
					publisher_id: resolveFileToken(
						argv["publisher-id"] as string | undefined,
						"publisher-id",
						"text"
					),
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
