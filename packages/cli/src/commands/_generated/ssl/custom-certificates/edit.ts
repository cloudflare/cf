import operation from "../../_operations/ssl/custom-certificates/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/ssl.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ssl custom-certificates edit <custom-certificate-id>\n\nUpload a new private key and/or PEM/CRT for the SSL certificate. Note: PATCHing a configuration for sni_custom certificates will result in a new resource id being returned, and the previous one being deleted."
			)
			.positional("custom-certificate-id", {
				type: "string",
				description: "Custom certificate identifier tag.",
				demandOption: true,
			}),
		{
			"bundle-method": {
				type: "string",
				description:
					"A ubiquitous bundle has the highest probability of being verified everywhere, even by clients using outdated or unusual trust stores. An optimal bundle uses the shortest chain and newest intermediates. And the force bundle verifies the chain, but does not otherwise modify it.",
				choices: ["ubiquitous", "optimal", "force"],
				defaultDescription: '"ubiquitous"',
			},
			certificate: {
				type: "string",
				description:
					"The zone's SSL certificate or certificate and the intermediate(s).",
			},
			"custom-csr-id": {
				type: "string",
				description: "The identifier for the Custom CSR that was used.",
			},
			deploy: {
				type: "string",
				description:
					"The environment to deploy the certificate to, defaults to production.",
				choices: ["staging", "production"],
				defaultDescription: '"production"',
			},
			"geo-restrictions-label": {
				type: "string",
				description: "The geo_restrictions.label field",
				choices: ["us", "eu", "highest_security"],
			},
			policy: {
				type: "string",
				description:
					'Specify the policy that determines the region where your private key will be held locally. HTTPS connections to any excluded data center will still be fully encrypted, but will incur some latency while Keyless SSL is used to complete the handshake with the nearest allowed data center. Any combination of countries, specified by their two letter country code (https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2#Officially_assigned_code_elements) can be chosen, such as \'country: IN\', as well as \'region: EU\' which refers to the EU region. If there are too few data centers satisfying the policy, it will be rejected.\nNote: The API accepts this field as either "policy" or "policy_restrictions" in requests. Responses return this field as "policy_restrictions".',
			},
			"private-key": {
				type: "string",
				description:
					"The zone's private key. Not required if custom_csr_id is provided, in which case the private key is retrieved from the CSR record held by Cloudflare.",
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
	command: "edit <custom-certificate-id>",
	describe: "Edit SSL Configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ssl custom-certificates edit",
				classification: {
					safeFlags: [
						"bundle-method",
						"deploy",
						"geo-restrictions-label",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf ssl custom-certificates edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"custom-certificate-id": String(
									argv["custom-certificate-id"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								custom_certificate_id: argv["custom-certificate-id"],
							}),
							sensitiveBodyPaths: [["private_key"]],
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							custom_certificate_id: argv["custom-certificate-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					bundle_method: argv["bundle-method"],
					certificate: argv["certificate"],
					custom_csr_id: argv["custom-csr-id"],
					deploy: argv["deploy"],
					geo_restrictions: {
						label: argv["geo-restrictions-label"],
					},
					policy: argv["policy"],
					private_key: argv["private-key"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ssl custom-certificates edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"custom-certificate-id": String(
								argv["custom-certificate-id"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							custom_certificate_id: argv["custom-certificate-id"],
						}),
						sensitiveBodyPaths: [["private_key"]],
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						custom_certificate_id: argv["custom-certificate-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
