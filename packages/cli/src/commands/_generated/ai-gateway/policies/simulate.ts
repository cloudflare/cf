import operation from "../../_operations/ai-gateway/policies/simulate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * simulate command
 * @generated from apis/overlays/ai-gateway.ts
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
				"$0 ai-gateway policies simulate <gateway-id>\n\nShows what the gateway's policies would decide for a test request, without sending it or recording spend. Pass `draft_ids` to apply drafts over the live policies first: the result is what committing those drafts would decide."
			)
			.positional("gateway-id", {
				type: "string",
				description: "The gateway ID.",
				demandOption: true,
			}),
		{
			"draft-ids": {
				type: "string",
				array: true,
				description:
					"Drafts to apply over the live policies, as committing them would. Leave out to test only the live policies.",
			},
			"identity-cf-common-name": {
				type: "string",
				description:
					"The common name of an Access service token, read as `cf.common_name`.",
			},
			"identity-cf-country": {
				type: "string",
				description:
					"The two-letter country code of the request, read as `cf.country`.",
			},
			"identity-cf-custom": {
				type: "string",
				description:
					'Custom claims of the Access JWT, read as `cf.custom`. Values are strings, numbers, booleans or lists of strings. Provide as a JSON object. Shape: {"<key>": (string | number | boolean | ...more)}.',
			},
			"identity-cf-script-name": {
				type: "string",
				description:
					"The Worker that called the AI binding, read as `cf.script_name`. Set only for requests from a Worker.",
			},
			"identity-cf-user-email": {
				type: "string",
				description:
					"The user's email. Empty for a service token, and by default.",
				defaultDescription: '""',
			},
			"identity-cf-user-groups": {
				type: "string",
				array: true,
				description:
					"The user's identity provider groups. The gateway lists both each group's name and its ID, so pass the ones your policies name.",
				defaultDescription: "[]",
			},
			"identity-cf-user-id": {
				type: "string",
				description: "The Access user ID, the `sub` claim of the Access JWT.",
			},
			"identity-metadata": {
				type: "string",
				description:
					'The `cf-aig-metadata` header of the request, read as `metadata`. Values are strings, numbers or booleans. As at the gateway, keys that start with `cf.` are ignored, and only the first 10 keys count. Provide as a JSON object. Shape: {"<key>": (string | number | boolean)}.',
			},
			model: {
				type: "string",
				description:
					"The model the test request asks for, as a caller sends it, such as `openai/gpt-5.5`, or `gpt-5.5` with the provider `openai`. Simulate resolves it to its full ID as the gateway does, and policies match that ID. An alias such as `dynamic/support` or `cloudflare/auto` is matched as an alias only. Policies on the models behind the alias are not evaluated, so the result can differ from the gateway for an alias. A Workers AI model whose `@cf/` name does not resolve to its catalog ID, such as `@cf/black-forest-labs/flux-1-schnell-v2` for `black-forest-labs/flux-schnell`, matches policies on only the name you send here; the gateway matches both.",
			},
			provider: {
				type: "string",
				description: "The provider the test request goes to, such as `openai`.",
			},
			spent: {
				type: "string",
				description:
					'Spend so far in USD, keyed by policy name, for each spend cap\'s budget. Budgets left out have spent nothing. Give policies unique names to set their spend apart. Provide as a JSON object. Shape: {"<key>": number}.',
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
	).check((argv) => {
		const groupSet = [
			"identity-cf-user-email",
			"identity-cf-user-groups",
			"identity-cf-user-id",
		].some((k) => argv[k] !== undefined);
		if (!argv.body && groupSet) {
			const missing = ["identity-cf-user-id"].filter(
				(k) => argv[k] === undefined
			);
			if (missing.length > 0) {
				throw new Error(
					`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --identity-cf-user-* flag is set`
				);
			}
		}
		return true;
	});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "simulate <gateway-id>",
	describe: "Simulate a request",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway policies simulate",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["model"] === undefined) {
						argv["model"] = await promptForRequiredField(
							"model",
							"The model the test request asks for, as a caller sends it, such as \`openai/gpt-5.5\`, or \`gpt-5.5\` with the provider \`openai\`. Simulate resolves it to its full ID as the gateway does, and policies match that ID. An alias such as \`dynamic/support\` or \`cloudflare/auto\` is matched as an alias only. Policies on the models behind the alias are not evaluated, so the result can differ from the gateway for an alias. A Workers AI model whose \`@cf/\` name does not resolve to its catalog ID, such as \`@cf/black-forest-labs/flux-1-schnell-v2\` for \`black-forest-labs/flux-schnell\`, matches policies on only the name you send here; the gateway matches both."
						);
					}
					if (argv["provider"] === undefined) {
						argv["provider"] = await promptForRequiredField(
							"provider",
							"The provider the test request goes to, such as \`openai\`."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway policies simulate",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/gateways/${argv["gateway-id"] == null ? "<gateway-id>" : encodeURIComponent(String(argv["gateway-id"]))}/policies/simulate`,
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											draft_ids: argv["draft-ids"],
											identity: {
												cf: {
													common_name: argv["identity-cf-common-name"],
													country: argv["identity-cf-country"],
													custom: parseJsonMap(
														argv["identity-cf-custom"],
														"identity-cf-custom"
													),
													script_name: argv["identity-cf-script-name"],
													user: {
														email: argv["identity-cf-user-email"],
														groups: argv["identity-cf-user-groups"],
														id: argv["identity-cf-user-id"],
													},
												},
												metadata: parseJsonMap(
													argv["identity-metadata"],
													"identity-metadata"
												),
											},
											model: argv["model"],
											provider: argv["provider"],
											spent: parseJsonMap(argv["spent"], "spent"),
										},
										[
											["identity", "cf", "custom"],
											["identity", "metadata"],
											["spent"],
										],
										["identity"]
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						draft_ids: argv["draft-ids"],
						identity: {
							cf: {
								common_name: argv["identity-cf-common-name"],
								country: argv["identity-cf-country"],
								custom: parseJsonMap(
									argv["identity-cf-custom"],
									"identity-cf-custom"
								),
								script_name: argv["identity-cf-script-name"],
								user: {
									email: argv["identity-cf-user-email"],
									groups: argv["identity-cf-user-groups"],
									id: argv["identity-cf-user-id"],
								},
							},
							metadata: parseJsonMap(
								argv["identity-metadata"],
								"identity-metadata"
							),
						},
						model: argv["model"],
						provider: argv["provider"],
						spent: parseJsonMap(argv["spent"], "spent"),
					},
					[["identity", "cf", "custom"], ["identity", "metadata"], ["spent"]],
					["identity"]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
