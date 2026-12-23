import operation from "../../_operations/ssl/keyless-certificates/edit.js";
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
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ssl keyless-certificates edit <keyless-certificate-id>\n\nThis will update attributes of a Keyless SSL. Consists of one or more of the following: host,name,port."
			)
			.positional("keyless-certificate-id", {
				type: "string",
				description: "Keyless certificate identifier tag.",
				demandOption: true,
			}),
		{
			enabled: {
				type: "boolean",
				description: "Whether or not the Keyless SSL is on or off.",
				deprecated: true,
			},
			host: { type: "string", description: "The keyless SSL name." },
			name: { type: "string", description: "The keyless SSL name." },
			port: {
				type: "number",
				description:
					"The keyless SSL port used to communicate between Cloudflare and the client's Keyless SSL server.",
				defaultDescription: "24008",
			},
			"tunnel-private-ip": {
				type: "string",
				description: "Private IP of the Key Server Host.",
			},
			"tunnel-vnet-id": {
				type: "string",
				description: "Cloudflare Tunnel Virtual Network ID.",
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
		.coerce("port", finiteNumber("--port"))
		.check((argv) => {
			const groupSet = ["tunnel-private-ip", "tunnel-vnet-id"].some(
				(k) => argv[k] !== undefined
			);
			if (!argv.body && groupSet) {
				const missing = ["tunnel-private-ip", "tunnel-vnet-id"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --tunnel-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <keyless-certificate-id>",
	describe: "Edit Keyless SSL Configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ssl keyless-certificates edit",
				classification: {
					safeFlags: ["enabled", "dry-run"],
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
							command: "cf ssl keyless-certificates edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"keyless-certificate-id": String(
									argv["keyless-certificate-id"] ?? ""
								),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								keyless_certificate_id: argv["keyless-certificate-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							keyless_certificate_id: argv["keyless-certificate-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					enabled: argv["enabled"],
					host: argv["host"],
					name: argv["name"],
					port: argv["port"],
					tunnel: {
						private_ip: argv["tunnel-private-ip"],
						vnet_id: argv["tunnel-vnet-id"],
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ssl keyless-certificates edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"keyless-certificate-id": String(
								argv["keyless-certificate-id"] ?? ""
							),
						},
						request: client.prepare(operation, {
							body: bodyData,
							zone_id: zoneId,
							keyless_certificate_id: argv["keyless-certificate-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						keyless_certificate_id: argv["keyless-certificate-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
