import operation from "../../_operations/network-interconnects/cnis/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/network-interconnects.ts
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 network-interconnects cnis update <cni>\n\nUpdates the configuration of an existing Cloud Network Interconnect (CNI), including connection parameters and routing settings."
			)
			.positional("cni", {
				type: "string",
				description: "CNI ID to retrieve information about",
				demandOption: true,
			}),
		{
			account: { type: "string", description: "Customer account tag" },
			"bgp-customer-asn": {
				type: "number",
				description: "ASN used on the customer end of the BGP session",
			},
			"bgp-extra-prefixes": {
				type: "string",
				array: true,
				description:
					"Extra set of static prefixes to advertise to the customer's end of the session\nPrefixes containing host bits will be normalized to contain network bits only.\nDuplicates are not allowed.",
			},
			"bgp-md5-key": {
				type: "string",
				description:
					"MD5 key to use for session authentication.\n\nNote that *this is not a security measure*. MD5 is not a valid security mechanism, and the\nkey is not treated as a secret value. This is *only* supported for preventing\nmisconfiguration, not for defending against malicious attacks.\n\nThe MD5 key, if set, must be of non-zero length and consist only of the following types of\ncharacter:\n\n* ASCII alphanumerics: `[a-zA-Z0-9]`\n* Special characters in the set `'!@#$%^&*()+[]{}<>/.,;:_-~`= \\|`\n\nIn other words, MD5 keys may contain any printable ASCII character aside from newline\n(0x0A), quotation mark (`\"`), vertical tab (0x0B), carriage return (0x0D), tab (0x09),\nform feed (0x0C), and the question mark (`?`). Requests specifying an MD5 key with one\nor more of these disallowed characters will be rejected.",
			},
			"bgp-mode": {
				type: "string",
				description:
					"Controls the customer-facing route exchange behavior. Omitting this field during an update preserves the current mode. When enabling BGP on a BGP-disabled CNI, an omitted or null mode defaults to AdvertiseOnly. Otherwise, null clears the explicitly selected mode.",
				choices: ["dynamic_route_exchange", "advertise_only"],
			},
			"cust-ip": {
				type: "string",
				description:
					"Customer end of the point-to-point link\n\nThis should always be inside the same prefix as `p2p_ip`.",
			},
			id: { type: "string", description: "The id field" },
			interconnect: {
				type: "string",
				description: "Interconnect identifier hosting this CNI",
			},
			"magic-conduit-name": {
				type: "string",
				description: "The magic.conduit_name field",
			},
			"magic-description": {
				type: "string",
				description: "The magic.description field",
			},
			"magic-mtu": { type: "number", description: "The magic.mtu field" },
			"p2p-ip": {
				type: "string",
				description: "Cloudflare end of the point-to-point link",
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
		.coerce("bgp-customer-asn", finiteNumber("--bgp-customer-asn"))
		.coerce("magic-mtu", finiteNumber("--magic-mtu"))
		.check((argv) => {
			const groupSet = [
				"bgp-customer-asn",
				"bgp-extra-prefixes",
				"bgp-md5-key",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["bgp-customer-asn", "bgp-extra-prefixes"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --bgp-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <cni>",
	describe: "Modify stored information about a CNI object",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "network-interconnects cnis update",
				classification: {
					safeFlags: ["bgp-mode", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["account"] === undefined) {
						argv["account"] = await promptForRequiredField(
							"account",
							"Customer account tag"
						);
					}
					if (argv["cust-ip"] === undefined) {
						argv["cust-ip"] = await promptForRequiredField(
							"cust-ip",
							"Customer end of the point-to-point link  This should always be inside the same prefix as \`p2p_ip\`."
						);
					}
					if (argv["id"] === undefined) {
						argv["id"] = await promptForRequiredField("id", "The id field");
					}
					if (argv["interconnect"] === undefined) {
						argv["interconnect"] = await promptForRequiredField(
							"interconnect",
							"Interconnect identifier hosting this CNI"
						);
					}
					if (argv["magic-conduit-name"] === undefined) {
						argv["magic-conduit-name"] = await promptForRequiredField(
							"magic-conduit-name",
							"The magic.conduit_name field"
						);
					}
					if (argv["magic-description"] === undefined) {
						argv["magic-description"] = await promptForRequiredField(
							"magic-description",
							"The magic.description field"
						);
					}
					if (argv["magic-mtu"] === undefined) {
						throw new Error(
							"--magic-mtu is required (or pass --body with this field set)."
						);
					}
					if (argv["p2p-ip"] === undefined) {
						argv["p2p-ip"] = await promptForRequiredField(
							"p2p-ip",
							"Cloudflare end of the point-to-point link"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf network-interconnects cnis update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cni/cnis/${argv["cni"] == null ? "<cni>" : encodeURIComponent(String(argv["cni"]))}`,
						pathParams: { cni: String(argv["cni"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										account: argv["account"],
										bgp: {
											customer_asn: argv["bgp-customer-asn"],
											extra_prefixes: argv["bgp-extra-prefixes"],
											md5_key: argv["bgp-md5-key"],
										},
										bgp_mode: argv["bgp-mode"],
										cust_ip: argv["cust-ip"],
										id: argv["id"],
										interconnect: argv["interconnect"],
										magic: {
											conduit_name: argv["magic-conduit-name"],
											description: argv["magic-description"],
											mtu: argv["magic-mtu"],
										},
										p2p_ip: argv["p2p-ip"],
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
							cni: argv["cni"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					account: argv["account"],
					bgp: {
						customer_asn: argv["bgp-customer-asn"],
						extra_prefixes: argv["bgp-extra-prefixes"],
						md5_key: argv["bgp-md5-key"],
					},
					bgp_mode: argv["bgp-mode"],
					cust_ip: argv["cust-ip"],
					id: argv["id"],
					interconnect: argv["interconnect"],
					magic: {
						conduit_name: argv["magic-conduit-name"],
						description: argv["magic-description"],
						mtu: argv["magic-mtu"],
					},
					p2p_ip: argv["p2p-ip"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						cni: argv["cni"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
