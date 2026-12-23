import operation from "../../../_operations/custom-hostnames/certificate-pack/certificates/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/custom-hostnames.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 custom-hostnames certificate-pack certificates update <certificate-id>\n\nReplace a single custom certificate within a certificate pack that contains two bundled certificates. The replacement must adhere to the following constraints. You can only replace an RSA certificate with another RSA certificate or an ECDSA certificate with another ECDSA certificate."
			)
			.positional("certificate-id", {
				type: "string",
				description: "Custom hostname identifier tag.",
				demandOption: true,
			}),
		{
			"custom-hostname-id": {
				type: "string",
				description: "Custom hostname identifier tag.",
				demandOption: true,
			},
			"certificate-pack-id": {
				type: "string",
				description: "Custom hostname identifier tag.",
				demandOption: true,
			},
			"custom-certificate": {
				type: "string",
				description: "If a custom uploaded certificate is used.",
			},
			"custom-key": {
				type: "string",
				description: "The key for a custom uploaded certificate.",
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
	command: "update <certificate-id>",
	describe: "Replace Custom Certificate and Custom Key In Custom Hostname",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "custom-hostnames certificate-pack certificates update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["custom-certificate"] === undefined) {
						argv["custom-certificate"] = await promptForRequiredField(
							"custom-certificate",
							"If a custom uploaded certificate is used."
						);
					}
					if (argv["custom-key"] === undefined) {
						argv["custom-key"] = await promptForRequiredField(
							"custom-key",
							"The key for a custom uploaded certificate.",
							{ kind: "secret" }
						);
					}
				};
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
							command:
								"cf custom-hostnames certificate-pack certificates update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"custom-hostname-id": String(argv["custom-hostname-id"] ?? ""),
								"certificate-pack-id": String(
									argv["certificate-pack-id"] ?? ""
								),
								"certificate-id": String(argv["certificate-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								custom_hostname_id: argv["custom-hostname-id"],
								certificate_pack_id: argv["certificate-pack-id"],
								certificate_id: argv["certificate-id"],
							}),
							sensitiveBodyPaths: [["custom_key"]],
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							custom_hostname_id: argv["custom-hostname-id"],
							certificate_pack_id: argv["certificate-pack-id"],
							certificate_id: argv["certificate-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					custom_certificate: argv["custom-certificate"],
					custom_key: argv["custom-key"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf custom-hostnames certificate-pack certificates update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"custom-hostname-id": String(argv["custom-hostname-id"] ?? ""),
							"certificate-pack-id": String(argv["certificate-pack-id"] ?? ""),
							"certificate-id": String(argv["certificate-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							custom_hostname_id: argv["custom-hostname-id"],
							certificate_pack_id: argv["certificate-pack-id"],
							certificate_id: argv["certificate-id"],
						}),
						sensitiveBodyPaths: [["custom_key"]],
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						custom_hostname_id: argv["custom-hostname-id"],
						certificate_pack_id: argv["certificate-pack-id"],
						certificate_id: argv["certificate-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
