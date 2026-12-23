import operation from "../../_operations/magic-transit/bgp-settings/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/magic-transit.ts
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
		yargs.usage(
			"$0 magic-transit bgp-settings update\n\nModifies the BGP settings for an account, including the default ASN and redistribution configuration."
		),
		{
			"cloudflare-asn": {
				type: "number",
				description:
					"The ASN Cloudflare uses for BGP sessions with all of the account's BGP-enabled GRE tunnels, IPsec tunnels, and interconnects. Route advertisements from Cloudflare to these on-ramps use this ASN. Defaults to 13335 if never set. It must not equal the customer ASN of any BGP-enabled tunnel or interconnect in the account, and cannot be 23456 (AS_TRANS), 65535, or 4294967295.",
			},
			"redistribute-static:wan": {
				type: "boolean",
				description:
					"Whether the account's static WAN routes are redistributed into BGP and advertised to BGP peers. Defaults to true if never set.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Fields that are omitted or null keep their current values.",
			},
		}
	).coerce("cloudflare-asn", finiteNumber("--cloudflare-asn"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update BGP Settings",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit bgp-settings update",
				classification: {
					safeFlags: ["redistribute-static:wan", "dry-run"],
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
							command: "cf magic-transit bgp-settings update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					cloudflare_asn: argv["cloudflare-asn"],
					redistribute: {
						"static:wan": argv["redistribute-static:wan"],
					},
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf magic-transit bgp-settings update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
