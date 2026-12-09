import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/abuse-reports.ts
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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 abuse-reports create <report-type>\n\nSubmit an abuse report of a particular type. Requires the abuse-reports entitlement on the account (Enterprise accounts have it by default; other accounts must request access) and an API token with the `Trust and Safety Write` permission. If the account is not entitled, the request is rejected with an HTTP `401` response (see below). Delegated reports: In limited circumstances, Cloudflare delegates processing of abuse reports to select customers who have established abuse-handling programs. For these customers, Cloudflare may forward abuse reports directly and in full—including reporter contact information, comments, and supporting evidence—without redaction or preprocessing by Cloudflare. This allows the customer to investigate and respond using their own policies and processes. For delegated reports, the report—including contact information and comments—will be forwarded to the customer in full regardless of the `host_notification` and `owner_notification` values."
		)
		.positional("report-type", {
			type: "string",
			description: "The report type to be submitted. Example: abuse_general",
			demandOption: true,
		})
		.option("act", {
			type: "string",
			description: "The act field",
			choices: [
				"abuse_dmca",
				"abuse_trademark",
				"abuse_general",
				"abuse_phishing",
				"abuse_children",
				"abuse_threat",
				"abuse_registrar_whois",
				"abuse_ncsei",
			],
		})
		.option("comments", {
			type: "string",
			description:
				"Any additional comments about the infringement not exceeding 2000 characters. With the exception of delegated reports, comments are kept internal to Cloudflare and not shared with the host or customer as part of regular processing. For the limited circumstances where we delegate reports to customers with established abuse-handling programs, comments may be shared in full.",
		})
		.option("company", {
			type: "string",
			description:
				"Text not exceeding 100 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("email", {
			type: "string",
			description:
				"A valid email of the abuse reporter. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("email2", {
			type: "string",
			description: "Should match the value provided in `email`",
		})
		.option("name", {
			type: "string",
			description:
				"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("reported-country", {
			type: "string",
			description: "Text containing 2 characters",
		})
		.option("reported-user-agent", {
			type: "string",
			description: "Text not exceeding 255 characters",
		})
		.option("tele", {
			type: "string",
			description:
				"Text not exceeding 20 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("title", {
			type: "string",
			description: "Text not exceeding 255 characters",
		})
		.option("urls", {
			type: "string",
			description:
				"A list of valid URLs separated by ‘\\n’ (new line character). The list of the URLs should not exceed 250 URLs. All URLs should have the same hostname. Each URL should be unique. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("address1", {
			type: "string",
			description:
				"Text not exceeding 100 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("agent-name", {
			type: "string",
			description:
				"The name of the copyright holder. Text not exceeding 60 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("agree", {
			type: "number",
			description:
				"Can be `0` for false or `1` for true. Must be value: 1 for DMCA reports",
		})
		.coerce("agree", finiteNumber("--agree"))
		.option("city", {
			type: "string",
			description:
				"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("country", {
			type: "string",
			description:
				"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("host-notification", {
			type: "string",
			description:
				"Notification type based on the abuse type. For delegated reports, the report—including contact information and comments—will be forwarded to the customer in full regardless of this value. NOTE: Copyright (DMCA) and Trademark reports cannot be anonymous.",
			choices: ["send", "send-anon"],
		})
		.option("original-work", {
			type: "string",
			description:
				"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("owner-notification", {
			type: "string",
			description:
				"Notification type based on the abuse type. For delegated reports, the report—including contact information and comments—will be forwarded to the customer in full regardless of this value. NOTE: Copyright (DMCA) and Trademark reports cannot be anonymous.",
			choices: ["send", "send-anon", "none"],
		})
		.option("signature", {
			type: "string",
			description:
				"Required for DMCA reports, should be same as Name. An affirmation that all information in the report is true and accurate while agreeing to the policies of Cloudflare's abuse reports",
		})
		.option("state", {
			type: "string",
			description:
				"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/).",
		})
		.option("justification", {
			type: "string",
			description:
				"A detailed description of the infringement, including any necessary access details and the exact steps needed to view the content, not exceeding 5000 characters.",
		})
		.option("trademark-number", {
			type: "string",
			description: "Text not exceeding 1000 characters",
		})
		.option("trademark-office", {
			type: "string",
			description: "Text not exceeding 1000 characters",
		})
		.option("trademark-symbol", {
			type: "string",
			description: "Text not exceeding 1000 characters",
		})
		.option("destination-ips", {
			type: "string",
			description:
				"A list of IP addresses separated by ‘\\n’ (new line character). The list of destination IPs should not exceed 30 IP addresses. Each one of the IP addresses ought to be unique.",
		})
		.option("ports-protocols", {
			type: "string",
			description:
				"A comma separated list of ports and protocols e.g. 80/TCP, 22/UDP. The total size of the field should not exceed 2000 characters. Each individual port/protocol should not exceed 100 characters. The list should not have more than 30 unique ports and protocols.",
		})
		.option("source-ips", {
			type: "string",
			description:
				"A list of IP addresses separated by ‘\\n’ (new line character). The list of source IPs should not exceed 30 IP addresses. Each one of the IP addresses ought to be unique.",
		})
		.option("ncmec-notification", {
			type: "string",
			description:
				"Notification type based on the abuse type. NOTE: Copyright (DMCA) and Trademark reports cannot be anonymous.\n",
			choices: ["send", "send-anon"],
		})
		.option("reg-who-request-reg-who-authorization-statement", {
			type: "string",
			description:
				"Optional authorization statement or power of attorney per RDP 10.2.1.3.",
		})
		.option("reg-who-request-reg-who-good-faith-affirmation", {
			type: "boolean",
			description:
				"Affirmation that the request is made in good faith per RDP 10.2.4. Must be true.",
		})
		.option("reg-who-request-reg-who-lawful-processing-agreement", {
			type: "boolean",
			description:
				"Agreement to process data lawfully per RDP 10.2.5. Must be true.",
		})
		.option("reg-who-request-reg-who-legal-basis", {
			type: "string",
			description:
				"Legal rights and rationale for the request per RDP 10.2.3. Required for all WHOIS requests.",
		})
		.option("reg-who-request-reg-who-request-type", {
			type: "string",
			description: "The type of WHOIS data request per RDP procedure.",
			choices: ["disclosure", "invalid_whois"],
		})
		.option("reg-who-request-reg-who-requested-data-elements", {
			type: "string",
			array: true,
			description:
				"The specific WHOIS data elements being requested per RDP 10.2.2. Required for all WHOIS requests.",
		})
		.option("reg-who-request-reg-who-requestor-type", {
			type: "string",
			description: "The nature of the requestor per RDP 10.2.1.2.",
			choices: ["government", "corporation", "individual"],
		})
		.option("ncsei-subject-representation", {
			type: "boolean",
			description:
				"If the submitter is the target of NCSEI in the URLs of the abuse report.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.conflicts("address1", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("address1", [
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
		])
		.conflicts("agent-name", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("agent-name", [
			"address1",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
		])
		.conflicts("agree", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("agree", [
			"address1",
			"agent-name",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
		])
		.conflicts("city", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("city", [
			"address1",
			"agent-name",
			"agree",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
		])
		.conflicts("country", [
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
		])
		.implies("country", ["host-notification"])
		.conflicts("host-notification", [
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
		])
		.conflicts("original-work", [
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("original-work", ["host-notification"])
		.conflicts("signature", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("signature", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"state",
		])
		.conflicts("state", [
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("state", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
		])
		.conflicts("justification", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"signature",
			"state",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("justification", ["host-notification"])
		.conflicts("trademark-number", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("trademark-number", [
			"host-notification",
			"justification",
			"trademark-office",
			"trademark-symbol",
		])
		.conflicts("trademark-office", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("trademark-office", [
			"host-notification",
			"justification",
			"trademark-number",
			"trademark-symbol",
		])
		.conflicts("trademark-symbol", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("trademark-symbol", [
			"host-notification",
			"justification",
			"trademark-number",
			"trademark-office",
		])
		.conflicts("destination-ips", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("destination-ips", ["host-notification", "justification"])
		.conflicts("ports-protocols", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("ports-protocols", ["host-notification", "justification"])
		.conflicts("source-ips", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"original-work",
			"signature",
			"state",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("source-ips", ["host-notification", "justification"])
		.conflicts("ncmec-notification", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"original-work",
			"signature",
			"state",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
			"ncsei-subject-representation",
		])
		.implies("ncmec-notification", ["host-notification", "justification"])
		.conflicts("reg-who-request-reg-who-authorization-statement", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-authorization-statement", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("reg-who-request-reg-who-good-faith-affirmation", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-good-faith-affirmation", [
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("reg-who-request-reg-who-lawful-processing-agreement", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-lawful-processing-agreement", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("reg-who-request-reg-who-legal-basis", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-legal-basis", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("reg-who-request-reg-who-request-type", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-request-type", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("reg-who-request-reg-who-requested-data-elements", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-requested-data-elements", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
		])
		.conflicts("reg-who-request-reg-who-requestor-type", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"country",
			"host-notification",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"ncsei-subject-representation",
		])
		.implies("reg-who-request-reg-who-requestor-type", [
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
		])
		.conflicts("ncsei-subject-representation", [
			"address1",
			"agent-name",
			"agree",
			"city",
			"original-work",
			"signature",
			"state",
			"justification",
			"trademark-number",
			"trademark-office",
			"trademark-symbol",
			"destination-ips",
			"ports-protocols",
			"source-ips",
			"ncmec-notification",
			"reg-who-request-reg-who-authorization-statement",
			"reg-who-request-reg-who-good-faith-affirmation",
			"reg-who-request-reg-who-lawful-processing-agreement",
			"reg-who-request-reg-who-legal-basis",
			"reg-who-request-reg-who-request-type",
			"reg-who-request-reg-who-requested-data-elements",
			"reg-who-request-reg-who-requestor-type",
		])
		.implies("ncsei-subject-representation", ["host-notification"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <report-type>",
	describe: "Submit an abuse report",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "abuse-reports create",
				classification: {
					safeFlags: [
						"act",
						"host-notification",
						"owner-notification",
						"ncmec-notification",
						"reg-who-request-reg-who-good-faith-affirmation",
						"reg-who-request-reg-who-lawful-processing-agreement",
						"reg-who-request-reg-who-request-type",
						"reg-who-request-reg-who-requestor-type",
						"ncsei-subject-representation",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["act"] === undefined) {
						argv["act"] = await promptForRequiredEnumField(
							"act",
							"The act field",
							[
								"abuse_dmca",
								"abuse_trademark",
								"abuse_general",
								"abuse_phishing",
								"abuse_children",
								"abuse_threat",
								"abuse_registrar_whois",
								"abuse_ncsei",
							] as const
						);
					}
					if (argv["email"] === undefined) {
						argv["email"] = await promptForRequiredField(
							"email",
							"A valid email of the abuse reporter. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/)."
						);
					}
					if (argv["email2"] === undefined) {
						argv["email2"] = await promptForRequiredField(
							"email2",
							"Should match the value provided in \`email\`"
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Text not exceeding 255 characters. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/)."
						);
					}
					if (argv["urls"] === undefined) {
						argv["urls"] = await promptForRequiredField(
							"urls",
							"A list of valid URLs separated by ‘\\n’ (new line character). The list of the URLs should not exceed 250 URLs. All URLs should have the same hostname. Each URL should be unique. This field may be released by Cloudflare to third parties such as the Lumen Database (https://lumendatabase.org/)."
						);
					}
					if (argv["owner-notification"] === undefined) {
						argv["owner-notification"] = await promptForRequiredEnumField(
							"owner-notification",
							"Notification type based on the abuse type. For delegated reports, the report—including contact information and comments—will be forwarded to the customer in full regardless of this value. NOTE: Copyright (DMCA) and Trademark reports cannot be anonymous.",
							["send", "send-anon", "none"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf abuse-reports create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/abuse-reports/${argv["report-type"] == null ? "<report-type>" : encodeURIComponent(String(argv["report-type"]))}`,
						pathParams: { "report-type": String(argv["report-type"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										act: argv["act"],
										comments: argv["comments"],
										company: argv["company"],
										email: argv["email"],
										email2: argv["email2"],
										name: argv["name"],
										reported_country: argv["reported-country"],
										reported_user_agent: argv["reported-user-agent"],
										tele: argv["tele"],
										title: argv["title"],
										urls: argv["urls"],
										address1: argv["address1"],
										agent_name: argv["agent-name"],
										agree: argv["agree"],
										city: argv["city"],
										country: argv["country"],
										host_notification: argv["host-notification"],
										original_work: argv["original-work"],
										owner_notification: argv["owner-notification"],
										signature: argv["signature"],
										state: argv["state"],
										justification: argv["justification"],
										trademark_number: argv["trademark-number"],
										trademark_office: argv["trademark-office"],
										trademark_symbol: argv["trademark-symbol"],
										destination_ips: argv["destination-ips"],
										ports_protocols: argv["ports-protocols"],
										source_ips: argv["source-ips"],
										ncmec_notification: argv["ncmec-notification"],
										reg_who_request: {
											reg_who_authorization_statement:
												argv["reg-who-request-reg-who-authorization-statement"],
											reg_who_good_faith_affirmation:
												argv["reg-who-request-reg-who-good-faith-affirmation"],
											reg_who_lawful_processing_agreement:
												argv[
													"reg-who-request-reg-who-lawful-processing-agreement"
												],
											reg_who_legal_basis:
												argv["reg-who-request-reg-who-legal-basis"],
											reg_who_request_type:
												argv["reg-who-request-reg-who-request-type"],
											reg_who_requested_data_elements:
												argv["reg-who-request-reg-who-requested-data-elements"],
											reg_who_requestor_type:
												argv["reg-who-request-reg-who-requestor-type"],
										},
										ncsei_subject_representation:
											argv["ncsei-subject-representation"],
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
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/abuse-reports/${encodeURIComponent(String(argv["report-type"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["act"] !== undefined)
					setNestedValue(bodyData, ["act"], argv["act"]);
				if (argv["comments"] !== undefined)
					setNestedValue(bodyData, ["comments"], argv["comments"]);
				if (argv["company"] !== undefined)
					setNestedValue(bodyData, ["company"], argv["company"]);
				if (argv["email"] !== undefined)
					setNestedValue(bodyData, ["email"], argv["email"]);
				if (argv["email2"] !== undefined)
					setNestedValue(bodyData, ["email2"], argv["email2"]);
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				if (argv["reported-country"] !== undefined)
					setNestedValue(
						bodyData,
						["reported_country"],
						argv["reported-country"]
					);
				if (argv["reported-user-agent"] !== undefined)
					setNestedValue(
						bodyData,
						["reported_user_agent"],
						argv["reported-user-agent"]
					);
				if (argv["tele"] !== undefined)
					setNestedValue(bodyData, ["tele"], argv["tele"]);
				if (argv["title"] !== undefined)
					setNestedValue(bodyData, ["title"], argv["title"]);
				if (argv["urls"] !== undefined)
					setNestedValue(bodyData, ["urls"], argv["urls"]);
				if (argv["address1"] !== undefined)
					setNestedValue(bodyData, ["address1"], argv["address1"]);
				if (argv["agent-name"] !== undefined)
					setNestedValue(bodyData, ["agent_name"], argv["agent-name"]);
				if (argv["agree"] !== undefined)
					setNestedValue(bodyData, ["agree"], argv["agree"]);
				if (argv["city"] !== undefined)
					setNestedValue(bodyData, ["city"], argv["city"]);
				if (argv["country"] !== undefined)
					setNestedValue(bodyData, ["country"], argv["country"]);
				if (argv["host-notification"] !== undefined)
					setNestedValue(
						bodyData,
						["host_notification"],
						argv["host-notification"]
					);
				if (argv["original-work"] !== undefined)
					setNestedValue(bodyData, ["original_work"], argv["original-work"]);
				if (argv["owner-notification"] !== undefined)
					setNestedValue(
						bodyData,
						["owner_notification"],
						argv["owner-notification"]
					);
				if (argv["signature"] !== undefined)
					setNestedValue(bodyData, ["signature"], argv["signature"]);
				if (argv["state"] !== undefined)
					setNestedValue(bodyData, ["state"], argv["state"]);
				if (argv["justification"] !== undefined)
					setNestedValue(bodyData, ["justification"], argv["justification"]);
				if (argv["trademark-number"] !== undefined)
					setNestedValue(
						bodyData,
						["trademark_number"],
						argv["trademark-number"]
					);
				if (argv["trademark-office"] !== undefined)
					setNestedValue(
						bodyData,
						["trademark_office"],
						argv["trademark-office"]
					);
				if (argv["trademark-symbol"] !== undefined)
					setNestedValue(
						bodyData,
						["trademark_symbol"],
						argv["trademark-symbol"]
					);
				if (argv["destination-ips"] !== undefined)
					setNestedValue(
						bodyData,
						["destination_ips"],
						argv["destination-ips"]
					);
				if (argv["ports-protocols"] !== undefined)
					setNestedValue(
						bodyData,
						["ports_protocols"],
						argv["ports-protocols"]
					);
				if (argv["source-ips"] !== undefined)
					setNestedValue(bodyData, ["source_ips"], argv["source-ips"]);
				if (argv["ncmec-notification"] !== undefined)
					setNestedValue(
						bodyData,
						["ncmec_notification"],
						argv["ncmec-notification"]
					);
				if (
					argv["reg-who-request-reg-who-authorization-statement"] !== undefined
				)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_authorization_statement"],
						argv["reg-who-request-reg-who-authorization-statement"]
					);
				if (
					argv["reg-who-request-reg-who-good-faith-affirmation"] !== undefined
				)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_good_faith_affirmation"],
						argv["reg-who-request-reg-who-good-faith-affirmation"]
					);
				if (
					argv["reg-who-request-reg-who-lawful-processing-agreement"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_lawful_processing_agreement"],
						argv["reg-who-request-reg-who-lawful-processing-agreement"]
					);
				if (argv["reg-who-request-reg-who-legal-basis"] !== undefined)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_legal_basis"],
						argv["reg-who-request-reg-who-legal-basis"]
					);
				if (argv["reg-who-request-reg-who-request-type"] !== undefined)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_request_type"],
						argv["reg-who-request-reg-who-request-type"]
					);
				if (
					argv["reg-who-request-reg-who-requested-data-elements"] !== undefined
				)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_requested_data_elements"],
						argv["reg-who-request-reg-who-requested-data-elements"]
					);
				if (argv["reg-who-request-reg-who-requestor-type"] !== undefined)
					setNestedValue(
						bodyData,
						["reg_who_request", "reg_who_requestor_type"],
						argv["reg-who-request-reg-who-requestor-type"]
					);
				if (argv["ncsei-subject-representation"] !== undefined)
					setNestedValue(
						bodyData,
						["ncsei_subject_representation"],
						argv["ncsei-subject-representation"]
					);
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/abuse-reports/${encodeURIComponent(String(argv["report-type"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
