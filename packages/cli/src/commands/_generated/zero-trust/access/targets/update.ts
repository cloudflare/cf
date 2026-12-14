import operation from "../../../_operations/zero-trust/access/targets/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust access targets update <target-id>\n\nUpdates an existing infrastructure access target by its ID."
			)
			.positional("target-id", {
				type: "string",
				description: "Target identifier",
				demandOption: true,
			}),
		{
			hostname: {
				type: "string",
				description:
					"A non-unique field that refers to a target. Case insensitive, maximum\nlength of 255 characters, supports the use of special characters dash\nand period, does not support spaces, and must start and end with an\nalphanumeric character.",
			},
			"ip-ipv4-ip-addr": {
				type: "string",
				description: "IP address of the target",
			},
			"ip-ipv4-virtual-network-id": {
				type: "string",
				description:
					"(optional) Private virtual network identifier for the target. If omitted, the default virtual network ID will be used.",
			},
			"ip-ipv6-ip-addr": {
				type: "string",
				description: "IP address of the target",
			},
			"ip-ipv6-virtual-network-id": {
				type: "string",
				description:
					"(optional) Private virtual network identifier for the target. If omitted, the default virtual network ID will be used.",
			},
			tags: {
				type: "string",
				description:
					'Optional tags to associate with the target. Keys and values are\nuser-defined strings. Provide as a JSON object. Shape: {"<key>": string}.',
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
	command: "update <target-id>",
	describe: "Update target",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access targets update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["hostname"] === undefined) {
						argv["hostname"] = await promptForRequiredField(
							"hostname",
							"A non-unique field that refers to a target. Case insensitive, maximum length of 255 characters, supports the use of special characters dash and period, does not support spaces, and must start and end with an alphanumeric character."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access targets update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/infrastructure/targets/${argv["target-id"] == null ? "<target-id>" : encodeURIComponent(String(argv["target-id"]))}`,
						pathParams: { "target-id": String(argv["target-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											hostname: argv["hostname"],
											ip: {
												ipv4: {
													ip_addr: argv["ip-ipv4-ip-addr"],
													virtual_network_id:
														argv["ip-ipv4-virtual-network-id"],
												},
												ipv6: {
													ip_addr: argv["ip-ipv6-ip-addr"],
													virtual_network_id:
														argv["ip-ipv6-virtual-network-id"],
												},
											},
											tags: parseJsonMap(argv["tags"], "tags"),
										},
										[["tags"]],
										["ip"]
									),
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
							target_id: argv["target-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						hostname: argv["hostname"],
						ip: {
							ipv4: {
								ip_addr: argv["ip-ipv4-ip-addr"],
								virtual_network_id: argv["ip-ipv4-virtual-network-id"],
							},
							ipv6: {
								ip_addr: argv["ip-ipv6-ip-addr"],
								virtual_network_id: argv["ip-ipv6-virtual-network-id"],
							},
						},
						tags: parseJsonMap(argv["tags"], "tags"),
					},
					[["tags"]],
					["ip"]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						target_id: argv["target-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
