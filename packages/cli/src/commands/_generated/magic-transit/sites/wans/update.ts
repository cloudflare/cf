import operation from "../../../_operations/magic-transit/sites/wans/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/magic-transit.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 magic-transit sites wans update <wan-id>\n\nUpdate a specific Site WAN."
			)
			.positional("wan-id", {
				type: "string",
				description: "Identifier",
				demandOption: true,
			}),
		{
			"site-id": {
				type: "string",
				description: "Identifier",
				demandOption: true,
			},
			"health-check-rate": {
				type: "string",
				description:
					"Magic WAN health check rate for tunnels created on this link.",
				choices: ["low", "mid", "high"],
			},
			"load-balance-inner-flows": {
				type: "boolean",
				description: "The load_balance_inner_flows field",
			},
			name: { type: "string", description: "The name field" },
			physport: { type: "number", description: "The physport field" },
			priority: { type: "number", description: "The priority field" },
			"provisioned-download-kbps": {
				type: "number",
				description:
					"Provisioned download rate of the WAN circuit in kilobits per second. Set to null to remove it.",
			},
			"provisioned-upload-kbps": {
				type: "number",
				description:
					"Provisioned upload rate of the WAN circuit in kilobits per second. Set to null to remove it.",
			},
			"static-addressing-address": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			"static-addressing-gateway-address": {
				type: "string",
				description: "A valid IPv4 address.",
			},
			"static-addressing-secondary-address": {
				type: "string",
				description: "A valid CIDR notation representing an IP range.",
			},
			"static-addressing-secondary-gateway-address": {
				type: "string",
				description:
					"Gateway address for the secondary connector of a high availability site. Set to null to remove it.",
			},
			"vlan-tag": {
				type: "number",
				description: "VLAN ID. Use zero for untagged.",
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
		.coerce("physport", finiteNumber("--physport"))
		.coerce("priority", finiteNumber("--priority"))
		.coerce(
			"provisioned-download-kbps",
			finiteNumber("--provisioned-download-kbps")
		)
		.coerce(
			"provisioned-upload-kbps",
			finiteNumber("--provisioned-upload-kbps")
		)
		.coerce("vlan-tag", finiteNumber("--vlan-tag"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <wan-id>",
	describe: "Update Site WAN",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit sites wans update",
				classification: {
					safeFlags: [
						"health-check-rate",
						"load-balance-inner-flows",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit sites wans update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/sites/${argv["site-id"] == null ? "<site-id>" : encodeURIComponent(String(argv["site-id"]))}/wans/${argv["wan-id"] == null ? "<wan-id>" : encodeURIComponent(String(argv["wan-id"]))}`,
						pathParams: {
							"site-id": String(argv["site-id"] ?? ""),
							"wan-id": String(argv["wan-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										health_check_rate: argv["health-check-rate"],
										load_balance_inner_flows: argv["load-balance-inner-flows"],
										name: argv["name"],
										physport: argv["physport"],
										priority: argv["priority"],
										provisioned_download_kbps:
											argv["provisioned-download-kbps"],
										provisioned_upload_kbps: argv["provisioned-upload-kbps"],
										static_addressing: {
											address: argv["static-addressing-address"],
											gateway_address:
												argv["static-addressing-gateway-address"],
											secondary_address:
												argv["static-addressing-secondary-address"],
											secondary_gateway_address:
												argv["static-addressing-secondary-gateway-address"],
										},
										vlan_tag: argv["vlan-tag"],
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
							site_id: argv["site-id"],
							wan_id: argv["wan-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					health_check_rate: argv["health-check-rate"],
					load_balance_inner_flows: argv["load-balance-inner-flows"],
					name: argv["name"],
					physport: argv["physport"],
					priority: argv["priority"],
					provisioned_download_kbps: argv["provisioned-download-kbps"],
					provisioned_upload_kbps: argv["provisioned-upload-kbps"],
					static_addressing: {
						address: argv["static-addressing-address"],
						gateway_address: argv["static-addressing-gateway-address"],
						secondary_address: argv["static-addressing-secondary-address"],
						secondary_gateway_address:
							argv["static-addressing-secondary-gateway-address"],
					},
					vlan_tag: argv["vlan-tag"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						site_id: argv["site-id"],
						wan_id: argv["wan-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
