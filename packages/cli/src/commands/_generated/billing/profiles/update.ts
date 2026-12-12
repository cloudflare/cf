import operation from "../../_operations/billing/profiles/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/billing.ts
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
			"$0 billing profiles update\n\nUpdates the billing profile for an account."
		)
		.option("address", {
			type: "string",
			description: "Street address line 1.",
		})
		.option("address2", {
			type: "string",
			description: "Street address line 2 (apt, suite, etc.).",
		})
		.option("billing-email", {
			type: "string",
			description: "Primary billing email address.",
		})
		.option("buying-rate-plan", {
			type: "string",
			description: "Rate plan being purchased right after profile setup.",
		})
		.option("captcha-challenge-jwt", {
			type: "string",
			description: "Captcha challenge JWT issued during onboarding.",
		})
		.option("cf-turnstile-response", {
			type: "string",
			description: "Cloudflare Turnstile response.",
		})
		.option("city", {
			type: "string",
			description: "City on the billing profile.",
		})
		.option("company", {
			type: "string",
			description: "Company name on the billing profile.",
		})
		.option("country", {
			type: "string",
			description: "ISO 3166-1 alpha-2 country code.",
		})
		.option("first-name", {
			type: "string",
			description: "First name on the billing profile.",
		})
		.option("h-captcha-response", {
			type: "string",
			description: "hCaptcha response.",
		})
		.option("last-name", {
			type: "string",
			description: "Last name on the billing profile.",
		})
		.option("preferred-locale", {
			type: "string",
			description: "Preferred locale for invoice rendering (BCP 47).",
		})
		.option("secondary-billing-email", {
			type: "string",
			description: "Secondary billing email address for CC on invoices.",
		})
		.option("state", {
			type: "string",
			description: "State or region on the billing profile.",
		})
		.option("tax-id-type", {
			type: "string",
			description: "Type of tax ID provided.",
		})
		.option("telephone", {
			type: "string",
			description: "Contact phone number.",
		})
		.option("vat", { type: "string", description: "VAT identifier." })
		.option("zipcode", { type: "string", description: "ZIP or postal code." })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Request body for creating or updating a billing profile.",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update Billing Profile",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "billing profiles update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf billing profiles update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/billing/profile`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										address: argv["address"],
										address2: argv["address2"],
										billing_email: argv["billing-email"],
										buying_rate_plan: argv["buying-rate-plan"],
										captcha_challenge_jwt: argv["captcha-challenge-jwt"],
										cf_turnstile_response: argv["cf-turnstile-response"],
										city: argv["city"],
										company: argv["company"],
										country: argv["country"],
										first_name: argv["first-name"],
										h_captcha_response: argv["h-captcha-response"],
										last_name: argv["last-name"],
										preferred_locale: argv["preferred-locale"],
										secondary_billing_email: argv["secondary-billing-email"],
										state: argv["state"],
										tax_id_type: argv["tax-id-type"],
										telephone: argv["telephone"],
										vat: argv["vat"],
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
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					address: argv["address"],
					address2: argv["address2"],
					billing_email: argv["billing-email"],
					buying_rate_plan: argv["buying-rate-plan"],
					captcha_challenge_jwt: argv["captcha-challenge-jwt"],
					cf_turnstile_response: argv["cf-turnstile-response"],
					city: argv["city"],
					company: argv["company"],
					country: argv["country"],
					first_name: argv["first-name"],
					h_captcha_response: argv["h-captcha-response"],
					last_name: argv["last-name"],
					preferred_locale: argv["preferred-locale"],
					secondary_billing_email: argv["secondary-billing-email"],
					state: argv["state"],
					tax_id_type: argv["tax-id-type"],
					telephone: argv["telephone"],
					vat: argv["vat"],
					zipcode: argv["zipcode"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
