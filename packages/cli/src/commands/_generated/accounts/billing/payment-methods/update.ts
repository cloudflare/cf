import operation from "../../../_operations/accounts/billing/payment-methods/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/accounts.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 accounts billing payment-methods update <payment-method-id>\n\nUpdates a payment method for an account."
		)
		.positional("payment-method-id", {
			type: "string",
			description: "Payment method identifier.",
			demandOption: true,
		})
		.option("address", {
			type: "string",
			description: "Billing address line 1.",
		})
		.option("address2", {
			type: "string",
			description: "Billing address line 2.",
		})
		.option("bank-account-type", {
			type: "string",
			description: "Bank account type.",
		})
		.option("bank-code", { type: "string", description: "Bank code." })
		.option("bank-country", { type: "string", description: "Bank country." })
		.option("bank-name", {
			type: "string",
			description: "Bank name for bank-based payment methods.",
		})
		.option("bank-routing-number", {
			type: "string",
			description: "Bank routing number.",
		})
		.option("cashapp-cash-tag", {
			type: "string",
			description: "Cash App cash tag.",
		})
		.option("city", { type: "string", description: "Billing city." })
		.option("country", { type: "string", description: "Billing country." })
		.option("default", {
			type: "boolean",
			description: "Whether this is the default payment method.",
		})
		.option("device-data", {
			type: "string",
			description: "Device data for fraud prevention.",
		})
		.option("first-name", {
			type: "string",
			description: "Billing first name.",
		})
		.option("last-name", { type: "string", description: "Billing last name." })
		.option("nick-name", {
			type: "string",
			description: "A nickname for the payment method.",
		})
		.option("payment-account-email", {
			type: "string",
			description: "Email associated with the payment account.",
		})
		.option("payment-email", {
			type: "string",
			description: "Payment email address.",
		})
		.option("payment-gateway", {
			type: "string",
			description: "The payment gateway used.",
		})
		.option("payment-nonce", {
			type: "string",
			description: "Payment nonce for tokenized payments.",
		})
		.option("state", { type: "string", description: "Billing state." })
		.option("type", {
			type: "string",
			description: "The payment method type.",
			choices: [
				"CREDIT_CARD",
				"PAYPAL",
				"CASHAPP",
				"SEPA_DEBIT",
				"LINK",
				"ACH_DIRECT_DEBIT",
			],
		})
		.option("zipcode", { type: "string", description: "Billing zip code." })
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
	command: "update <payment-method-id>",
	describe: "Update Payment Method",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "accounts billing payment-methods update",
				classification: {
					safeFlags: ["default", "type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf accounts billing payment-methods update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/payment-methods/${argv["payment-method-id"] == null ? "<payment-method-id>" : encodeURIComponent(String(argv["payment-method-id"]))}`,
						pathParams: {
							"payment-method-id": String(argv["payment-method-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										address: argv["address"],
										address2: argv["address2"],
										bank_account_type: argv["bank-account-type"],
										bank_code: argv["bank-code"],
										bank_country: argv["bank-country"],
										bank_name: argv["bank-name"],
										bank_routing_number: argv["bank-routing-number"],
										cashapp_cash_tag: argv["cashapp-cash-tag"],
										city: argv["city"],
										country: argv["country"],
										default: argv["default"],
										device_data: argv["device-data"],
										first_name: argv["first-name"],
										last_name: argv["last-name"],
										nick_name: argv["nick-name"],
										payment_account_email: argv["payment-account-email"],
										payment_email: argv["payment-email"],
										payment_gateway: argv["payment-gateway"],
										payment_nonce: argv["payment-nonce"],
										state: argv["state"],
										type: argv["type"],
										zipcode: argv["zipcode"],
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							payment_method_id: argv["payment-method-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					address: argv["address"],
					address2: argv["address2"],
					bank_account_type: argv["bank-account-type"],
					bank_code: argv["bank-code"],
					bank_country: argv["bank-country"],
					bank_name: argv["bank-name"],
					bank_routing_number: argv["bank-routing-number"],
					cashapp_cash_tag: argv["cashapp-cash-tag"],
					city: argv["city"],
					country: argv["country"],
					default: argv["default"],
					device_data: argv["device-data"],
					first_name: argv["first-name"],
					last_name: argv["last-name"],
					nick_name: argv["nick-name"],
					payment_account_email: argv["payment-account-email"],
					payment_email: argv["payment-email"],
					payment_gateway: argv["payment-gateway"],
					payment_nonce: argv["payment-nonce"],
					state: argv["state"],
					type: argv["type"],
					zipcode: argv["zipcode"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						payment_method_id: argv["payment-method-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
