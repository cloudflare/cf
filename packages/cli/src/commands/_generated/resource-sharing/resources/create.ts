import operation from "../../_operations/resource-sharing/resources/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/resource-sharing.ts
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
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 resource-sharing resources create <share-id>\n\nAdds a resource to an existing share, making it available to share recipients."
			)
			.positional("share-id", {
				type: "string",
				description: "Share identifier tag.",
				demandOption: true,
			}),
		{
			meta: {
				type: "string",
				description:
					'Resource Metadata. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"resource-account-id": {
				type: "string",
				description:
					"The account that owns the resource. Must match the `account_id` in the path.",
			},
			"resource-id": {
				type: "string",
				description:
					"Identifier assigned by the service that owns the shared resource.",
			},
			"resource-type": {
				type: "string",
				description: "Resource Type.",
				choices: [
					"custom-ruleset",
					"gateway-policy",
					"gateway-destination-ip",
					"gateway-block-page-settings",
					"gateway-extended-email-matching",
					"idp-federation-grant",
					"trust-grant",
				],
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
	command: "create <share-id>",
	describe: "Trigger a resource addition to a share",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "resource-sharing resources create",
				classification: {
					safeFlags: ["resource-type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["meta"] === undefined) {
						throw new Error(
							"--meta is required (or pass --body with this field set)."
						);
					}
					if (argv["resource-account-id"] === undefined) {
						argv["resource-account-id"] = await promptForRequiredField(
							"resource-account-id",
							"The account that owns the resource. Must match the \`account_id\` in the path."
						);
					}
					if (argv["resource-id"] === undefined) {
						argv["resource-id"] = await promptForRequiredField(
							"resource-id",
							"Identifier assigned by the service that owns the shared resource."
						);
					}
					if (argv["resource-type"] === undefined) {
						argv["resource-type"] = await promptForRequiredEnumField(
							"resource-type",
							"Resource Type.",
							[
								"custom-ruleset",
								"gateway-policy",
								"gateway-destination-ip",
								"gateway-block-page-settings",
								"gateway-extended-email-matching",
								"idp-federation-grant",
								"trust-grant",
							] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf resource-sharing resources create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/shares/${argv["share-id"] == null ? "<share-id>" : encodeURIComponent(String(argv["share-id"]))}/resources`,
						pathParams: { "share-id": String(argv["share-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body, [{ path: ["meta"], flag: "meta" }])
								: compactBody(
										{
											meta: parseJsonMap(argv["meta"], "meta", true),
											resource_account_id: argv["resource-account-id"],
											resource_id: argv["resource-id"],
											resource_type: argv["resource-type"],
										},
										[["meta"]]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? parseBody(argv.body, [{ path: ["meta"], flag: "meta" }])
						: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							share_id: argv["share-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						meta: parseJsonMap(argv["meta"], "meta", true),
						resource_account_id: argv["resource-account-id"],
						resource_id: argv["resource-id"],
						resource_type: argv["resource-type"],
					},
					[["meta"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						share_id: argv["share-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
