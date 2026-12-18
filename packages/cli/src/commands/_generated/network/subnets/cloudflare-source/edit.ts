import operation from "../../../_operations/network/subnets/cloudflare-source/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/network.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 network subnets cloudflare-source edit <address-family>\n\nUpdates the Cloudflare Source subnet of the given address family"
		)
		.positional("address-family", {
			type: "string",
			description: "IP address family, either \`v4\` (IPv4) or \`v6\` (IPv6)",
			demandOption: true,
		})
		.option("comment", {
			type: "string",
			description: "An optional description of the subnet.",
		})
		.option("name", {
			type: "string",
			description: "A user-friendly name for the subnet.",
		})
		.option("network", {
			type: "string",
			description:
				"The private IPv4 or IPv6 range defining the subnet, in CIDR notation.",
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
	command: "edit <address-family>",
	describe: "Update Cloudflare Source Subnet",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "network subnets cloudflare-source edit",
				classification: {
					safeFlags: ["dry-run"],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								address_family: argv["address-family"],
							},
							{
								command: "cf network subnets cloudflare-source edit",
								path: "/accounts/{account_id}/zerotrust/subnets/cloudflare_source/{address_family}",
								pathParams: { address_family: "address-family" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							address_family: argv["address-family"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					comment: argv["comment"],
					name: argv["name"],
					network: argv["network"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							address_family: argv["address-family"],
						},
						{
							command: "cf network subnets cloudflare-source edit",
							path: "/accounts/{account_id}/zerotrust/subnets/cloudflare_source/{address_family}",
							pathParams: { address_family: "address-family" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						address_family: argv["address-family"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
