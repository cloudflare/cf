import operation from "../../_operations/mcp/servers/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/mcp.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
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
				"$0 mcp servers update <id>\n\nUpdates an MCP server's configuration and credentials."
			)
			.positional("id", {
				type: "string",
				description: "Unique identifier for the MCP server.",
				demandOption: true,
			}),
		{
			"auth-credentials": {
				type: "string",
				description:
					'Credential configuration for the upstream MCP server. For auth_type "bearer", either a raw token string (e.g. "sk-abc123"), which is wrapped server-side as `Authorization: Bearer <token>`, or a JSON-encoded object of the form `{"headers":{"Header-Name":"value",...}}` for custom or multiple static headers (e.g. Cloudflare Access service tokens: `{"headers":{"cf-access-client-id":"...","cf-access-client-secret":"..."}}`). For auth_type "oauth" with a pre-registered client, send a JSON-encoded object containing `auth_mode:"manual"`, `config.authorization_endpoint`, `config.token_endpoint`, and `registration_info.client_id`. Also provide `registration_info.redirect_uris` unless `is_shared_oauth_callback_enabled` is true. Optional fields include `config.issuer`, `config.revocation_endpoint`, `registration_info.scope`, and `registration_info.token_endpoint_auth_method`. Send the client secret in the separate `client_secret` field. Omit `auth_credentials` on update to preserve the existing configuration.',
			},
			"automatic-xaa-enabled": {
				type: "boolean",
				description:
					"Compatibility field for xaa_mode. Both automatic and allow_unadvertised read as true. Writing this field alone selects automatic for true or off for false. Omit it on unrelated updates to preserve the current mode. New servers default to off.",
			},
			"client-secret": {
				type: "string",
				description:
					"Provides 'client_secret' for a pre-registered OAuth client. This field is accepted on create or update only when 'auth_credentials.auth_mode' is 'manual'. It is required when creating an MCP server with manual OAuth credentials or changing an existing server to use manual OAuth credentials. Omit 'client_secret' on update to preserve the existing secret. Provide a new 'client_secret' to rotate the secret. The secret is never returned by read, create, or update requests.",
			},
			description: {
				type: "string",
				description: "Optional description of the MCP server.",
			},
			"is-shared-oauth-callback-enabled": {
				type: "boolean",
				description:
					"When true, per-user authorization uses the shared Cloudflare callback URL as the 'redirect_uri' instead of the portal callback URL. The default is false. Set 'is_shared_oauth_callback_enabled' to true to enable the shared Cloudflare callback URL for this MCP server.",
			},
			name: { type: "string", description: "Display name for the MCP server." },
			"secure-web-gateway": {
				type: "boolean",
				description:
					"Route outbound traffic to this MCP server through Zero Trust Secure Web Gateway.",
			},
			"updated-prompts": {
				type: "string",
				description:
					'Prompt overrides. Omit to preserve, send [] to clear, or null to reset the field to absence. Provide as a JSON array of objects or null. Shape: [{"name": string, "alias"?: string, "description"?: string, "enabled"?: boolean}]. ? marks optional keys.',
			},
			"updated-tools": {
				type: "string",
				description:
					'Tool overrides. Omit to preserve, send [] to clear, or null to reset the field to absence. Provide as a JSON array of objects or null. Shape: [{"name": string, "alias"?: string, "description"?: string, "enabled"?: boolean}]. ? marks optional keys.',
			},
			"xaa-mode": {
				type: "string",
				description:
					"Per-server XAA preference for on-behalf connections. The automatic mode requires advertised support. The allow_unadvertised mode also permits attempts after successful discovery without the profile. Off skips attempts. Unknown discovery never enables a new attempt. Omit on create for off or on update to preserve the setting.",
				choices: ["automatic", "allow_unadvertised", "off"],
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
	describe: "Update an MCP Server",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "mcp servers update",
				classification: {
					safeFlags: [
						"automatic-xaa-enabled",
						"is-shared-oauth-callback-enabled",
						"secure-web-gateway",
						"xaa-mode",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf mcp servers update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/ai-controls/mcp/servers/${argv["id"] == null ? "<id>" : encodeURIComponent(String(argv["id"]))}`,
						pathParams: { id: String(argv["id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										auth_credentials: argv["auth-credentials"],
										automatic_xaa_enabled: argv["automatic-xaa-enabled"],
										client_secret: argv["client-secret"],
										description: argv["description"],
										is_shared_oauth_callback_enabled:
											argv["is-shared-oauth-callback-enabled"],
										name: argv["name"],
										secure_web_gateway: argv["secure-web-gateway"],
										updated_prompts: parseObjectArray(
											argv["updated-prompts"],
											"updated-prompts",
											true
										),
										updated_tools: parseObjectArray(
											argv["updated-tools"],
											"updated-tools",
											true
										),
										xaa_mode: argv["xaa-mode"],
									}),
						sensitiveBodyPaths: [["auth_credentials"], ["client_secret"]],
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
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					auth_credentials: argv["auth-credentials"],
					automatic_xaa_enabled: argv["automatic-xaa-enabled"],
					client_secret: argv["client-secret"],
					description: argv["description"],
					is_shared_oauth_callback_enabled:
						argv["is-shared-oauth-callback-enabled"],
					name: argv["name"],
					secure_web_gateway: argv["secure-web-gateway"],
					updated_prompts: parseObjectArray(
						argv["updated-prompts"],
						"updated-prompts",
						true
					),
					updated_tools: parseObjectArray(
						argv["updated-tools"],
						"updated-tools",
						true
					),
					xaa_mode: argv["xaa-mode"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
