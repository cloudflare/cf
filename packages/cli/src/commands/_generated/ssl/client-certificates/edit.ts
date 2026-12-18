import operation from "../../_operations/ssl/client-certificates/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/ssl.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ssl client-certificates edit <client-certificate-id>\n\nIf a API Shield mTLS Client Certificate is in a pending_revocation state, you may reactivate it with this endpoint."
		)
		.positional("client-certificate-id", {
			type: "string",
			description: "Client Certificate Tag",
			demandOption: true,
		})
		.option("reactivate", {
			type: "boolean",
			description: "The reactivate field",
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
	command: "edit <client-certificate-id>",
	describe: "Reactivate Client Certificate",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ssl client-certificates edit",
				classification: {
					safeFlags: ["reactivate", "dry-run"],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								zone_id: zoneId,
								client_certificate_id: argv["client-certificate-id"],
							},
							{
								command: "cf ssl client-certificates edit",
								path: "/zones/{zone_id}/client_certificates/{client_certificate_id}",
								pathParams: {
									zone_id: "zone-id",
									client_certificate_id: "client-certificate-id",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							client_certificate_id: argv["client-certificate-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					reactivate: argv["reactivate"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							zone_id: zoneId,
							client_certificate_id: argv["client-certificate-id"],
						},
						{
							command: "cf ssl client-certificates edit",
							path: "/zones/{zone_id}/client_certificates/{client_certificate_id}",
							pathParams: {
								zone_id: "zone-id",
								client_certificate_id: "client-certificate-id",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						client_certificate_id: argv["client-certificate-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
