import operation from "../../../_operations/ai-gateway/gateways/providers/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ai-gateway gateways providers update <id>\n\nChecks a new API key against the gateway's Secrets Store and updates the provider config's key preview, or changes the identity settings of a config that holds an IAM role. Nothing else can change."
			)
			.positional("id", {
				type: "string",
				description: "ID",
				demandOption: true,
			}),
		{
			"gateway-id": {
				type: "string",
				description: "Unique identifier of the AI Gateway within the account.",
				demandOption: true,
			},
			"aws-role-identity-tracking": {
				type: "boolean",
				description:
					"Whether AI Gateway tells AWS who made each request. When on, AI Gateway assumes the role a second time with the request's identity as source identity and session tags, so CloudTrail and cost reports show each user. This needs the trust policy to let the role assume itself. When off, every request uses the session named in `role_session_name`. Defaults to on.",
			},
			"aws-role-role-arn": {
				type: "string",
				description:
					"ARN of the IAM role in your AWS account that AI Gateway assumes for requests. The role's trust policy must allow AI Gateway as the returned OIDC fields describe.",
			},
			"aws-role-source-identity": {
				type: "string",
				description:
					"The source identity and session name that AI Gateway sends AWS when the Cloudflare Access principal is a user: the user's ID (`uuid`) or email address (`email`). When the principal is a service token, AI Gateway sends its common name (the Client ID) instead. A value longer than 64 characters is cut to 64. A user value with characters that AWS does not accept is replaced by the user's ID. Defaults to `uuid`.",
				choices: ["uuid", "email"],
			},
			"aws-role-sts-region": {
				type: "string",
				description:
					"AWS region whose STS endpoint AI Gateway calls to assume the role. STS must be active for this region in your account. It does not set the Bedrock region.",
			},
			secret: {
				type: "string",
				description:
					"New provider API key, to check against the secret in the gateway's Secrets Store. This request does not store the key: update the secret first. Required for a config that holds a key.",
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
	command: "update <id>",
	describe: "Update a provider config",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway gateways providers update",
				classification: {
					safeFlags: [
						"aws-role-identity-tracking",
						"aws-role-source-identity",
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
							command: "cf ai-gateway gateways providers update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"gateway-id": String(argv["gateway-id"] ?? ""),
								id: String(argv["id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								gateway_id: argv["gateway-id"],
								id: argv["id"],
							}),
							sensitiveBodyPaths: [["secret"]],
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					aws_role: {
						identity_tracking: argv["aws-role-identity-tracking"],
						role_arn: argv["aws-role-role-arn"],
						source_identity: argv["aws-role-source-identity"],
						sts_region: argv["aws-role-sts-region"],
					},
					secret: argv["secret"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-gateway gateways providers update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"gateway-id": String(argv["gateway-id"] ?? ""),
							id: String(argv["id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							id: argv["id"],
						}),
						sensitiveBodyPaths: [["secret"]],
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
