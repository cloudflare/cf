import operation from "../../../_operations/network/routes/hostname/edit.js";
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
			"$0 network routes hostname edit <hostname-route-id>\n\nUpdates a hostname route."
		)
		.positional("hostname-route-id", {
			type: "string",
			description: "The hostname route ID.",
			demandOption: true,
		})
		.option("comment", {
			type: "string",
			description: "An optional description of the hostname route.",
		})
		.option("hostname", {
			type: "string",
			description: "The hostname of the route.",
		})
		.option("tunnel-id", { type: "string", description: "UUID of the tunnel." })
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
	command: "edit <hostname-route-id>",
	describe: "Update hostname route",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "network routes hostname edit",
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
								hostname_route_id: argv["hostname-route-id"],
							},
							{
								command: "cf network routes hostname edit",
								path: "/accounts/{account_id}/zerotrust/routes/hostname/{hostname_route_id}",
								pathParams: { hostname_route_id: "hostname-route-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							hostname_route_id: argv["hostname-route-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					comment: argv["comment"],
					hostname: argv["hostname"],
					tunnel_id: argv["tunnel-id"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							hostname_route_id: argv["hostname-route-id"],
						},
						{
							command: "cf network routes hostname edit",
							path: "/accounts/{account_id}/zerotrust/routes/hostname/{hostname_route_id}",
							pathParams: { hostname_route_id: "hostname-route-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						hostname_route_id: argv["hostname-route-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
