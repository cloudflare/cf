import operation from "../../_operations/ssl/certificate-packs/edit.js";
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
				"$0 ssl certificate-packs edit <certificate-pack-id>\n\nFor a given zone, restart validation or add cloudflare branding for an advanced certificate pack. The former is only a validation operation for a Certificate Pack in a validation_timed_out status."
			)
			.positional("certificate-pack-id", {
				type: "string",
				description: "The unique identifier for a certificate_pack.",
				demandOption: true,
			}),
		{
			"cloudflare-branding": {
				type: "boolean",
				description:
					"Whether or not to add Cloudflare Branding for the order.  This will add a subdomain of sni.cloudflaressl.com as the Common Name if set to true.",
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
	command: "edit <certificate-pack-id>",
	describe:
		"Restart Validation or Update Advanced Certificate Manager Certificate Pack",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ssl certificate-packs edit",
				classification: {
					safeFlags: ["cloudflare-branding", "dry-run"],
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
							command: "cf ssl certificate-packs edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"certificate-pack-id": String(
									argv["certificate-pack-id"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								certificate_pack_id: argv["certificate-pack-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							certificate_pack_id: argv["certificate-pack-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					cloudflare_branding: argv["cloudflare-branding"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ssl certificate-packs edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"certificate-pack-id": String(argv["certificate-pack-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							certificate_pack_id: argv["certificate-pack-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						certificate_pack_id: argv["certificate-pack-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
