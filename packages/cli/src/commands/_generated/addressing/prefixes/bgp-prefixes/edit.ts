import operation from "../../../_operations/addressing/prefixes/bgp-prefixes/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/addressing.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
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
				"$0 addressing prefixes bgp-prefixes edit <bgp-prefix-id>\n\nUpdate the properties of a BGP Prefix, such as the on demand advertisement status (advertised or withdrawn)."
			)
			.positional("bgp-prefix-id", {
				type: "string",
				description: "Identifier of BGP Prefix.",
				demandOption: true,
			}),
		{
			"prefix-id": {
				type: "string",
				description: "Identifier of an IP Prefix.",
				demandOption: true,
			},
			"asn-prepend-count": {
				type: "number",
				description:
					"Number of times to prepend the Cloudflare ASN to the BGP AS-Path attribute",
				defaultDescription: "0",
			},
			"auto-advertise-withdraw": {
				type: "boolean",
				description:
					"Determines if Cloudflare advertises a BYOIP BGP prefix even when there is no matching BGP prefix in the Magic routing table. When true, Cloudflare will automatically withdraw the BGP prefix when there are no matching BGP routes, and will resume advertising when there is at least one matching BGP route.",
				defaultDescription: "false",
			},
			"on-demand-advertised": {
				type: "boolean",
				description: "The on_demand.advertised field",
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
	).coerce("asn-prepend-count", finiteNumber("--asn-prepend-count"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <bgp-prefix-id>",
	describe: "Update BGP Prefix",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "addressing prefixes bgp-prefixes edit",
				classification: {
					safeFlags: [
						"auto-advertise-withdraw",
						"on-demand-advertised",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf addressing prefixes bgp-prefixes edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"prefix-id": String(argv["prefix-id"] ?? ""),
								"bgp-prefix-id": String(argv["bgp-prefix-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								prefix_id: argv["prefix-id"],
								bgp_prefix_id: argv["bgp-prefix-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							prefix_id: argv["prefix-id"],
							bgp_prefix_id: argv["bgp-prefix-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					asn_prepend_count: argv["asn-prepend-count"],
					auto_advertise_withdraw: argv["auto-advertise-withdraw"],
					on_demand: {
						advertised: argv["on-demand-advertised"],
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf addressing prefixes bgp-prefixes edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"prefix-id": String(argv["prefix-id"] ?? ""),
							"bgp-prefix-id": String(argv["bgp-prefix-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							prefix_id: argv["prefix-id"],
							bgp_prefix_id: argv["bgp-prefix-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						prefix_id: argv["prefix-id"],
						bgp_prefix_id: argv["bgp-prefix-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
