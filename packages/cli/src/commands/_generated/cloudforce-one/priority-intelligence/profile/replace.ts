import operation from "../../../_operations/cloudforce-one/priority-intelligence/profile/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { validateBodyUnions } from "#lib/body-unions.js";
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
			"$0 cloudforce-one priority-intelligence profile replace\n\nCreates or replaces the account's organization profile: who the organization is, such as its name, brands, domains, sector, regions, key systems and suppliers. All of the account's Priority Intelligence Requirements share it. An account has at most one profile, and it does not count against the PIR quota. Send structured `organization` facts, which structured PIRs inherit and from which the profile text is generated, or free `profile` text. `revision` must match the stored profile's, or 0 when there is none; it is required with `organization`. Free `profile` text cannot replace structured facts; delete the profile first to switch back."
		),
		{
			"organization-additional-context": {
				type: "string",
				description: "The organization.additional_context field",
			},
			"organization-facts-brands": {
				type: "string",
				array: true,
				description: "The organization.facts.brands field",
			},
			"organization-facts-domains": {
				type: "string",
				array: true,
				description: "The organization.facts.domains field",
			},
			"organization-facts-key-suppliers": {
				type: "string",
				description:
					'The organization.facts.key_suppliers field. Provide as a JSON array of objects. Shape: [{"name": string, "domains"?: [string]}]. ? marks optional keys.',
			},
			"organization-facts-operating-countries": {
				type: "string",
				array: true,
				description: "The organization.facts.operating_countries field",
			},
			"organization-facts-organization-name": {
				type: "string",
				description: "The organization.facts.organization_name field",
			},
			"organization-facts-peers": {
				type: "string",
				description:
					'The organization.facts.peers field. Provide as a JSON array of objects. Shape: [{"name": string, "domains"?: [string]}]. ? marks optional keys.',
			},
			"organization-facts-protected-targets": {
				type: "string",
				array: true,
				description: "The organization.facts.protected_targets field",
			},
			"organization-facts-sectors": {
				type: "string",
				array: true,
				description: "The organization.facts.sectors field",
			},
			"organization-facts-technologies": {
				type: "string",
				array: true,
				description: "The organization.facts.technologies field",
			},
			"organization-schema-version": {
				type: "number",
				description: "The organization.schema_version field",
			},
			revision: {
				type: "number",
				description:
					"The `revision` the change is based on; 0 when the account has no profile yet.",
			},
			"organization-profile": {
				type: "string",
				description:
					"Who the organization is: its name, brands, domains, sector, regions, key systems and suppliers. Shared by all of the account's PIRs to judge how relevant intelligence is to the organization.",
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
	)
		.coerce(
			"organization-schema-version",
			finiteNumber("--organization-schema-version")
		)
		.coerce("revision", finiteNumber("--revision"));
}

type Args = InferArgs<typeof builder>;
const bodyUnions: Parameters<typeof validateBodyUnions>[1] = [
	{
		path: [],
		alternatives: [
			{
				type: "object",
				properties: {
					organization: {
						type: "object",
						properties: {
							additional_context: { type: "string" },
							facts: {
								type: "object",
								properties: {
									brands: {
										type: "array",
										items: { type: "string" },
										maxItems: 20,
									},
									domains: {
										type: "array",
										items: { type: "string" },
										maxItems: 50,
									},
									key_suppliers: {
										type: "array",
										items: {
											type: "object",
											properties: {
												domains: {
													type: "array",
													items: { type: "string" },
													maxItems: 20,
												},
												name: { type: "string" },
											},
											required: ["name"],
											additionalProperties: false,
										},
										maxItems: 20,
									},
									operating_countries: {
										type: "array",
										items: { type: "string" },
										maxItems: 50,
									},
									organization_name: { type: "string" },
									peers: {
										type: "array",
										items: {
											type: "object",
											properties: {
												domains: {
													type: "array",
													items: { type: "string" },
													maxItems: 20,
												},
												name: { type: "string" },
											},
											required: ["name"],
											additionalProperties: false,
										},
										maxItems: 20,
									},
									protected_targets: {
										type: "array",
										items: {
											enum: [
												"organization",
												"customers",
												"employees",
												"executives",
												"partners",
												"events",
												"products-infrastructure",
											],
										},
										maxItems: 7,
									},
									sectors: {
										type: "array",
										items: {
											enum: [
												"aerospace",
												"agriculture",
												"automotive",
												"chemical",
												"commercial",
												"communications",
												"construction",
												"defense",
												"education",
												"energy",
												"entertainment",
												"financial-services",
												"government-local",
												"government-national",
												"government-public-services",
												"government-regional",
												"healthcare",
												"hospitality-leisure",
												"infrastructure",
												"insurance",
												"manufacturing",
												"mining",
												"non-profit",
												"pharmaceuticals",
												"professional-services",
												"retail",
												"technology",
												"telecommunications",
												"transportation",
												"utilities",
											],
										},
										maxItems: 10,
									},
									technologies: {
										type: "array",
										items: { type: "string" },
										maxItems: 50,
									},
								},
								required: ["organization_name"],
								additionalProperties: false,
							},
							schema_version: { enum: [1] },
						},
						required: ["facts", "schema_version"],
						additionalProperties: false,
					},
					revision: { type: "number" },
				},
				required: ["organization", "revision"],
				additionalProperties: false,
			},
			{
				type: "object",
				properties: {
					profile: { type: "string" },
					revision: { type: "number" },
				},
				required: ["profile"],
				additionalProperties: false,
			},
		],
		flags: [
			{
				path: ["organization", "additional_context"],
				name: "--organization-additional-context",
			},
			{
				path: ["organization", "facts", "brands"],
				name: "--organization-facts-brands",
			},
			{
				path: ["organization", "facts", "domains"],
				name: "--organization-facts-domains",
			},
			{
				path: ["organization", "facts", "key_suppliers"],
				name: "--organization-facts-key-suppliers",
			},
			{
				path: ["organization", "facts", "operating_countries"],
				name: "--organization-facts-operating-countries",
			},
			{
				path: ["organization", "facts", "organization_name"],
				name: "--organization-facts-organization-name",
			},
			{
				path: ["organization", "facts", "peers"],
				name: "--organization-facts-peers",
			},
			{
				path: ["organization", "facts", "protected_targets"],
				name: "--organization-facts-protected-targets",
			},
			{
				path: ["organization", "facts", "sectors"],
				name: "--organization-facts-sectors",
			},
			{
				path: ["organization", "facts", "technologies"],
				name: "--organization-facts-technologies",
			},
			{
				path: ["organization", "schema_version"],
				name: "--organization-schema-version",
			},
			{ path: ["revision"], name: "--revision" },
			{ path: ["profile"], name: "--organization-profile" },
		],
	},
];

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace",
	describe: "Create or replace the organization profile",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one priority-intelligence profile replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one priority-intelligence profile replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/v2/priority-intelligence/profile`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: validateBodyUnions(
										compactBody({
											organization: {
												additional_context:
													argv["organization-additional-context"],
												facts: {
													brands: argv["organization-facts-brands"],
													domains: argv["organization-facts-domains"],
													key_suppliers: parseObjectArray(
														argv["organization-facts-key-suppliers"],
														"organization-facts-key-suppliers"
													),
													operating_countries:
														argv["organization-facts-operating-countries"],
													organization_name:
														argv["organization-facts-organization-name"],
													peers: parseObjectArray(
														argv["organization-facts-peers"],
														"organization-facts-peers"
													),
													protected_targets:
														argv["organization-facts-protected-targets"],
													sectors: argv["organization-facts-sectors"],
													technologies: argv["organization-facts-technologies"],
												},
												schema_version: argv["organization-schema-version"],
											},
											revision: argv["revision"],
											profile: argv["organization-profile"],
										}),
										bodyUnions
									),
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
					organization: {
						additional_context: argv["organization-additional-context"],
						facts: {
							brands: argv["organization-facts-brands"],
							domains: argv["organization-facts-domains"],
							key_suppliers: parseObjectArray(
								argv["organization-facts-key-suppliers"],
								"organization-facts-key-suppliers"
							),
							operating_countries:
								argv["organization-facts-operating-countries"],
							organization_name: argv["organization-facts-organization-name"],
							peers: parseObjectArray(
								argv["organization-facts-peers"],
								"organization-facts-peers"
							),
							protected_targets: argv["organization-facts-protected-targets"],
							sectors: argv["organization-facts-sectors"],
							technologies: argv["organization-facts-technologies"],
						},
						schema_version: argv["organization-schema-version"],
					},
					revision: argv["revision"],
					profile: argv["organization-profile"],
				});
				validateBodyUnions(bodyData, bodyUnions);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
