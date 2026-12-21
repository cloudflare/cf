import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/registrar-sandbox.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 registrar-sandbox registrations contacts update <domain-name>\n\nUpdates existing contacts for a domain registered with Cloudflare under this account. ### Request modes Choose one format for the `contacts` object: - **All contacts:** Put a partial contact directly under `contacts` to apply the same changes to every role that has a stored contact. - **Per role:** Put partial contacts under the keys for the roles you want to update: `registrant`, `administrator`, `technical`, or `billing`. Use `GET /accounts/{account_id}/registrar/registrations/{domain_name}/contacts` to see which roles exist. Adding and removing roles is not supported. You can send a full contact or just the fields you want to change, such as `phone` or `email`. Omitted fields keep their current values. Send `null` to clear `fax` or `postal_info.organization` where the registry allows it. Within `contacts`, empty objects, blank strings, and unknown fields are rejected. The server ignores unchanged fields. If the request would make no changes, the server returns `422 Unprocessable Entity`. ### Synchronous and asynchronous responses By default, the server waits a limited time for the update to finish. If it succeeds during that window, the server returns `200 OK`. Otherwise, an accepted update returns `202 Accepted`. Check `result.state` before polling the URL in `result.links.self`. Send `Prefer: respond-async` to skip the wait and receive `202 Accepted` immediately. ### Change of Registrant approval A material change to the registrant may require [Change of Registrant approval](https://developers.cloudflare.com/registrar/account-options/domain-contact-updates/). When the state is `action_required` and `context.cor_status` is `pending`, a Change of Registrant request is sent to each email address in `context.confirmation_sent_to`. Each recipient must approve by `context.cor_expires_at`. No contact changes from this request are applied until all required approvals are received, including changes to other roles."
			)
			.positional("domain-name", {
				type: "string",
				description: "Fully qualified name of the registered domain.",
				demandOption: true,
			}),
		{
			prefer: {
				type: "string",
				description:
					"Set to `respond-async` to receive an immediate `202 Accepted`\nwithout waiting for the operation to complete (RFC 7240).\n\nCombine multiple preferences in the same header using standard\ncomma-separated syntax.",
			},
			"contacts-email": {
				type: "string",
				description: "Email address for the contact.",
			},
			"contacts-fax": {
				type: "string",
				description:
					"Fax number in international format (`+{country_code}.{number}`). Send `null` to clear it.",
			},
			"contacts-phone": {
				type: "string",
				description:
					"Phone number in international format (`+{country_code}.{number}`).",
			},
			"contacts-postal-info-address-city": {
				type: "string",
				description: "City or locality name.",
			},
			"contacts-postal-info-address-country-code": {
				type: "string",
				description: "Two-letter country code per ISO 3166-1 alpha-2.",
			},
			"contacts-postal-info-address-postal-code": {
				type: "string",
				description: "Postal or ZIP code.",
			},
			"contacts-postal-info-address-state": {
				type: "string",
				description: "State, province, or region.",
			},
			"contacts-postal-info-address-street": {
				type: "string",
				description:
					"Complete street address, including any building or suite number.",
			},
			"contacts-postal-info-name": {
				type: "string",
				description: "Full contact name as a single string.",
			},
			"contacts-postal-info-organization": {
				type: "string",
				description:
					"Organization or company name. Send `null` to clear it where the registry allows.",
			},
			"contacts-administrator-email": {
				type: "string",
				description: "Email address for the contact.",
			},
			"contacts-administrator-fax": {
				type: "string",
				description:
					"Fax number in international format (`+{country_code}.{number}`). Send `null` to clear it.",
			},
			"contacts-administrator-phone": {
				type: "string",
				description:
					"Phone number in international format (`+{country_code}.{number}`).",
			},
			"contacts-administrator-postal-info-name": {
				type: "string",
				description: "Full contact name as a single string.",
			},
			"contacts-administrator-postal-info-organization": {
				type: "string",
				description:
					"Organization or company name. Send `null` to clear it where the registry allows.",
			},
			"contacts-billing-email": {
				type: "string",
				description: "Email address for the contact.",
			},
			"contacts-billing-fax": {
				type: "string",
				description:
					"Fax number in international format (`+{country_code}.{number}`). Send `null` to clear it.",
			},
			"contacts-billing-phone": {
				type: "string",
				description:
					"Phone number in international format (`+{country_code}.{number}`).",
			},
			"contacts-billing-postal-info-name": {
				type: "string",
				description: "Full contact name as a single string.",
			},
			"contacts-billing-postal-info-organization": {
				type: "string",
				description:
					"Organization or company name. Send `null` to clear it where the registry allows.",
			},
			"contacts-registrant-email": {
				type: "string",
				description: "Email address for the contact.",
			},
			"contacts-registrant-fax": {
				type: "string",
				description:
					"Fax number in international format (`+{country_code}.{number}`). Send `null` to clear it.",
			},
			"contacts-registrant-phone": {
				type: "string",
				description:
					"Phone number in international format (`+{country_code}.{number}`).",
			},
			"contacts-registrant-postal-info-name": {
				type: "string",
				description: "Full contact name as a single string.",
			},
			"contacts-registrant-postal-info-organization": {
				type: "string",
				description:
					"Organization or company name. Send `null` to clear it where the registry allows.",
			},
			"contacts-technical-email": {
				type: "string",
				description: "Email address for the contact.",
			},
			"contacts-technical-fax": {
				type: "string",
				description:
					"Fax number in international format (`+{country_code}.{number}`). Send `null` to clear it.",
			},
			"contacts-technical-phone": {
				type: "string",
				description:
					"Phone number in international format (`+{country_code}.{number}`).",
			},
			"contacts-technical-postal-info-name": {
				type: "string",
				description: "Full contact name as a single string.",
			},
			"contacts-technical-postal-info-organization": {
				type: "string",
				description:
					"Organization or company name. Send `null` to clear it where the registry allows.",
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <domain-name>",
	describe: "Update Registration Contacts",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "registrar-sandbox registrations contacts update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["prefer"] !== undefined)
					headers["Prefer"] = String(argv["prefer"]);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf registrar-sandbox registrations contacts update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/registrar-sandbox/registrations/${argv["domain-name"] == null ? "<domain-name>" : encodeURIComponent(String(argv["domain-name"]))}/contacts`,
						pathParams: { "domain-name": String(argv["domain-name"] ?? "") },
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										contacts: {
											email: argv["contacts-email"],
											fax: argv["contacts-fax"],
											phone: argv["contacts-phone"],
											postal_info: {
												address: {
													city: argv["contacts-postal-info-address-city"],
													country_code:
														argv["contacts-postal-info-address-country-code"],
													postal_code:
														argv["contacts-postal-info-address-postal-code"],
													state: argv["contacts-postal-info-address-state"],
													street: argv["contacts-postal-info-address-street"],
												},
												name: argv["contacts-postal-info-name"],
												organization: argv["contacts-postal-info-organization"],
											},
											administrator: {
												email: argv["contacts-administrator-email"],
												fax: argv["contacts-administrator-fax"],
												phone: argv["contacts-administrator-phone"],
												postal_info: {
													name: argv["contacts-administrator-postal-info-name"],
													organization:
														argv[
															"contacts-administrator-postal-info-organization"
														],
												},
											},
											billing: {
												email: argv["contacts-billing-email"],
												fax: argv["contacts-billing-fax"],
												phone: argv["contacts-billing-phone"],
												postal_info: {
													name: argv["contacts-billing-postal-info-name"],
													organization:
														argv["contacts-billing-postal-info-organization"],
												},
											},
											registrant: {
												email: argv["contacts-registrant-email"],
												fax: argv["contacts-registrant-fax"],
												phone: argv["contacts-registrant-phone"],
												postal_info: {
													name: argv["contacts-registrant-postal-info-name"],
													organization:
														argv[
															"contacts-registrant-postal-info-organization"
														],
												},
											},
											technical: {
												email: argv["contacts-technical-email"],
												fax: argv["contacts-technical-fax"],
												phone: argv["contacts-technical-phone"],
												postal_info: {
													name: argv["contacts-technical-postal-info-name"],
													organization:
														argv["contacts-technical-postal-info-organization"],
												},
											},
										},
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
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/registrar-sandbox/registrations/${encodeURIComponent(String(argv["domain-name"]))}/contacts`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["contacts-email"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "email"],
						argv["contacts-email"]
					);
				if (argv["contacts-fax"] !== undefined)
					setNestedValue(bodyData, ["contacts", "fax"], argv["contacts-fax"]);
				if (argv["contacts-phone"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "phone"],
						argv["contacts-phone"]
					);
				if (argv["contacts-postal-info-address-city"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "address", "city"],
						argv["contacts-postal-info-address-city"]
					);
				if (argv["contacts-postal-info-address-country-code"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "address", "country_code"],
						argv["contacts-postal-info-address-country-code"]
					);
				if (argv["contacts-postal-info-address-postal-code"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "address", "postal_code"],
						argv["contacts-postal-info-address-postal-code"]
					);
				if (argv["contacts-postal-info-address-state"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "address", "state"],
						argv["contacts-postal-info-address-state"]
					);
				if (argv["contacts-postal-info-address-street"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "address", "street"],
						argv["contacts-postal-info-address-street"]
					);
				if (argv["contacts-postal-info-name"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "name"],
						argv["contacts-postal-info-name"]
					);
				if (argv["contacts-postal-info-organization"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "postal_info", "organization"],
						argv["contacts-postal-info-organization"]
					);
				if (argv["contacts-administrator-email"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "administrator", "email"],
						argv["contacts-administrator-email"]
					);
				if (argv["contacts-administrator-fax"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "administrator", "fax"],
						argv["contacts-administrator-fax"]
					);
				if (argv["contacts-administrator-phone"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "administrator", "phone"],
						argv["contacts-administrator-phone"]
					);
				if (argv["contacts-administrator-postal-info-name"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "administrator", "postal_info", "name"],
						argv["contacts-administrator-postal-info-name"]
					);
				if (
					argv["contacts-administrator-postal-info-organization"] !== undefined
				)
					setNestedValue(
						bodyData,
						["contacts", "administrator", "postal_info", "organization"],
						argv["contacts-administrator-postal-info-organization"]
					);
				if (argv["contacts-billing-email"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "billing", "email"],
						argv["contacts-billing-email"]
					);
				if (argv["contacts-billing-fax"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "billing", "fax"],
						argv["contacts-billing-fax"]
					);
				if (argv["contacts-billing-phone"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "billing", "phone"],
						argv["contacts-billing-phone"]
					);
				if (argv["contacts-billing-postal-info-name"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "billing", "postal_info", "name"],
						argv["contacts-billing-postal-info-name"]
					);
				if (argv["contacts-billing-postal-info-organization"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "billing", "postal_info", "organization"],
						argv["contacts-billing-postal-info-organization"]
					);
				if (argv["contacts-registrant-email"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "registrant", "email"],
						argv["contacts-registrant-email"]
					);
				if (argv["contacts-registrant-fax"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "registrant", "fax"],
						argv["contacts-registrant-fax"]
					);
				if (argv["contacts-registrant-phone"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "registrant", "phone"],
						argv["contacts-registrant-phone"]
					);
				if (argv["contacts-registrant-postal-info-name"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "registrant", "postal_info", "name"],
						argv["contacts-registrant-postal-info-name"]
					);
				if (argv["contacts-registrant-postal-info-organization"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "registrant", "postal_info", "organization"],
						argv["contacts-registrant-postal-info-organization"]
					);
				if (argv["contacts-technical-email"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "technical", "email"],
						argv["contacts-technical-email"]
					);
				if (argv["contacts-technical-fax"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "technical", "fax"],
						argv["contacts-technical-fax"]
					);
				if (argv["contacts-technical-phone"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "technical", "phone"],
						argv["contacts-technical-phone"]
					);
				if (argv["contacts-technical-postal-info-name"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "technical", "postal_info", "name"],
						argv["contacts-technical-postal-info-name"]
					);
				if (argv["contacts-technical-postal-info-organization"] !== undefined)
					setNestedValue(
						bodyData,
						["contacts", "technical", "postal_info", "organization"],
						argv["contacts-technical-postal-info-organization"]
					);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PATCH",
						`/accounts/${accountId}/registrar-sandbox/registrations/${encodeURIComponent(String(argv["domain-name"]))}/contacts`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
