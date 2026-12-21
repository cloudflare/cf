import operation from "../../../_operations/ai-gateway/gateways/providers/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { validateBodyUnions } from "#lib/body-unions.js";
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
				"$0 ai-gateway gateways providers create <gateway-id>\n\nStores an upstream AI provider API key for an AI Gateway in the Secrets Store configured on the gateway, with an optional rate limit. Pass `secret` to store a new key, or omit it to use an existing Secrets Store secret. For aws-bedrock, pass `aws_role` instead to have AI Gateway assume an IAM role in your AWS account."
			)
			.positional("gateway-id", {
				type: "string",
				description: "Unique identifier of the AI Gateway within the account.",
				demandOption: true,
			}),
		{
			alias: { type: "string", description: "The alias field" },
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
			"default-config": {
				type: "boolean",
				description: "The default_config field",
			},
			"provider-slug": {
				type: "string",
				description:
					"The provider the key is for, such as `openai`. On a gateway whose `secret_name_format` is `internal_id`, a custom provider's keys are stored under its `id`, not `custom-<slug>`.",
			},
			"rate-limit": { type: "number", description: "The rate_limit field" },
			"rate-limit-period": {
				type: "number",
				description: "The rate_limit_period field",
			},
			secret: {
				type: "string",
				description:
					"Provider API key to store in the Secrets Store configured on the gateway, under the name the response's `secret_name` gives. Omit it to use a secret already stored under that name.",
			},
			"secret-id": { type: "string", description: "The secret_id field" },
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
		.coerce("rate-limit", finiteNumber("--rate-limit"))
		.coerce("rate-limit-period", finiteNumber("--rate-limit-period"));
}

type Args = InferArgs<typeof builder>;
const bodyUnions: Parameters<typeof validateBodyUnions>[1] = [
	{
		path: [],
		alternatives: [
			{
				type: "object",
				properties: {
					alias: { type: "string" },
					aws_role: {
						type: "object",
						properties: {
							identity_tracking: { type: "boolean" },
							role_arn: { type: "string" },
							source_identity: { enum: ["uuid", "email"] },
							sts_region: { type: "string" },
						},
						required: ["role_arn", "sts_region"],
						additionalProperties: false,
					},
					default_config: { type: "boolean" },
					provider_slug: { enum: ["aws-bedrock"] },
					rate_limit: { type: "number" },
					rate_limit_period: { type: "number" },
				},
				required: ["alias", "aws_role", "default_config", "provider_slug"],
				additionalProperties: false,
			},
			{
				type: "object",
				properties: {
					alias: { type: "string" },
					default_config: { type: "boolean" },
					provider_slug: { type: "string" },
					rate_limit: { type: "number" },
					rate_limit_period: { type: "number" },
					secret: { type: "string" },
					secret_id: { type: "string" },
				},
				required: ["alias", "default_config", "provider_slug"],
				additionalProperties: false,
			},
		],
		flags: [
			{ path: ["alias"], name: "--alias" },
			{
				path: ["aws_role", "identity_tracking"],
				name: "--aws-role-identity-tracking",
			},
			{ path: ["aws_role", "role_arn"], name: "--aws-role-role-arn" },
			{
				path: ["aws_role", "source_identity"],
				name: "--aws-role-source-identity",
			},
			{ path: ["aws_role", "sts_region"], name: "--aws-role-sts-region" },
			{ path: ["default_config"], name: "--default-config" },
			{ path: ["provider_slug"], name: "--provider-slug" },
			{ path: ["rate_limit"], name: "--rate-limit" },
			{ path: ["rate_limit_period"], name: "--rate-limit-period" },
			{ path: ["secret"], name: "--secret" },
			{ path: ["secret_id"], name: "--secret-id" },
		],
	},
];

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <gateway-id>",
	describe: "Store a provider key",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway gateways providers create",
				classification: {
					safeFlags: [
						"aws-role-identity-tracking",
						"aws-role-source-identity",
						"default-config",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway gateways providers create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/gateways/${argv["gateway-id"] == null ? "<gateway-id>" : encodeURIComponent(String(argv["gateway-id"]))}/provider_configs`,
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: validateBodyUnions(
										compactBody({
											alias: argv["alias"],
											aws_role: {
												identity_tracking: argv["aws-role-identity-tracking"],
												role_arn: argv["aws-role-role-arn"],
												source_identity: argv["aws-role-source-identity"],
												sts_region: argv["aws-role-sts-region"],
											},
											default_config: argv["default-config"],
											provider_slug: argv["provider-slug"],
											rate_limit: argv["rate-limit"],
											rate_limit_period: argv["rate-limit-period"],
											secret: argv["secret"],
											secret_id: argv["secret-id"],
										}),
										bodyUnions
									),
						sensitiveBodyPaths: [["secret"]],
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

				// Assemble request body from individual flags
				const bodyData = compactBody({
					alias: argv["alias"],
					aws_role: {
						identity_tracking: argv["aws-role-identity-tracking"],
						role_arn: argv["aws-role-role-arn"],
						source_identity: argv["aws-role-source-identity"],
						sts_region: argv["aws-role-sts-region"],
					},
					default_config: argv["default-config"],
					provider_slug: argv["provider-slug"],
					rate_limit: argv["rate-limit"],
					rate_limit_period: argv["rate-limit-period"],
					secret: argv["secret"],
					secret_id: argv["secret-id"],
				});
				validateBodyUnions(bodyData, bodyUnions);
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
