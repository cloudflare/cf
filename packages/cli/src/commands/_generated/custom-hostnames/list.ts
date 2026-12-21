import operation from "../_operations/custom-hostnames/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/custom-hostnames.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 custom-hostnames list\n\nList, search, sort, and filter all of your custom hostnames."
		),
		{
			hostname: {
				type: "string",
				description:
					"Fully qualified domain name to match against. This parameter cannot be used with the 'id', 'hostname.exact', 'hostname.contain', or 'hostname.startsWith' parameters.",
			},
			"hostname-exact": {
				type: "string",
				description:
					"Fully qualified domain name to match against. This parameter cannot be used with the 'id', 'hostname', 'hostname.contain', or 'hostname.startsWith' parameters.",
			},
			"hostname-starts-with": {
				type: "string",
				description:
					"Filters hostnames by a prefix match on the hostname value. This parameter cannot be used with the 'id', 'hostname', 'hostname.exact', or 'hostname.contain' parameters.",
			},
			"hostname-contain": {
				type: "string",
				description:
					"Filters hostnames by a substring match on the hostname value. This parameter cannot be used with the 'id', 'hostname', 'hostname.exact', or 'hostname.startsWith' parameters.",
			},
			id: {
				type: "string",
				description:
					"Hostname ID to match against. This ID was generated and returned during the initial custom_hostname creation. This parameter cannot be used with the 'hostname', 'hostname.exact', 'hostname.contain', or 'hostname.startsWith' parameters.",
			},
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of hostnames per page.",
				defaultDescription: "20",
			},
			order: {
				type: "string",
				description: "Field to order hostnames by.",
				choices: ["ssl", "ssl_status"],
				defaultDescription: '"ssl"',
			},
			direction: {
				type: "string",
				description: "Direction to order hostnames.",
				choices: ["asc", "desc"],
			},
			"ssl-status": {
				type: "string",
				description: "Filter by SSL certificate status.",
				choices: [
					"initializing",
					"pending_validation",
					"deleted",
					"pending_issuance",
					"pending_deployment",
					"pending_deletion",
					"pending_expiration",
					"expired",
					"active",
					"initializing_timed_out",
					"validation_timed_out",
					"issuance_timed_out",
					"deployment_timed_out",
					"deletion_timed_out",
					"pending_cleanup",
					"staging_deployment",
					"staging_active",
					"deactivating",
					"inactive",
					"backup_issued",
					"holding_deployment",
				],
			},
			"hostname-status": {
				type: "string",
				description: "Filter by the hostname's activation status.",
				choices: [
					"active",
					"pending",
					"active_redeploying",
					"moved",
					"pending_deletion",
					"deleted",
					"pending_blocked",
					"pending_migration",
					"pending_provisioned",
					"test_pending",
					"test_active",
					"test_active_apex",
					"test_blocked",
					"test_failed",
					"provisioned",
					"blocked",
				],
			},
			"certificate-authority": {
				type: "string",
				description:
					"Filter by the certificate authority that issued the SSL certificate.",
				choices: ["google", "lets_encrypt", "ssl_com"],
			},
			wildcard: {
				type: "boolean",
				description:
					"Filter by whether the custom hostname is a wildcard hostname.",
			},
			"custom-origin-server": {
				type: "string",
				description: "Filter by custom origin server name.",
			},
			ssl: {
				type: "string",
				description:
					"Whether to filter hostnames based on if they have SSL enabled.",
				choices: ["0", "1"],
				defaultDescription: "0",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Custom Hostnames",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "custom-hostnames list",
				classification: {
					safeFlags: [
						"order",
						"direction",
						"ssl-status",
						"hostname-status",
						"certificate-authority",
						"wildcard",
						"ssl",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					hostname: argv["hostname"],
					"hostname.exact": argv["hostname-exact"],
					"hostname.startsWith": argv["hostname-starts-with"],
					"hostname.contain": argv["hostname-contain"],
					id: argv["id"],
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
					ssl_status: argv["ssl-status"],
					hostname_status: argv["hostname-status"],
					certificate_authority: argv["certificate-authority"],
					wildcard: argv["wildcard"],
					custom_origin_server: argv["custom-origin-server"],
					ssl: argv["ssl"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf custom-hostnames list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/custom_hostnames`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { zone_id: zoneId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
