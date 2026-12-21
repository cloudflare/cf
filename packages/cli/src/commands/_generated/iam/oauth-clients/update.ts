import operation from "../../_operations/iam/oauth-clients/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/iam.ts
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
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 iam oauth-clients update <oauth-client-id>\n\nUpdate an existing OAuth client. Only include fields you want to update."
			)
			.positional("oauth-client-id", {
				type: "string",
				description: "The unique identifier for an OAuth client.",
				demandOption: true,
			}),
		{
			"allowed-cors-origins": {
				type: "string",
				array: true,
				description: "Array of allowed CORS origins.",
			},
			"client-name": {
				type: "string",
				description: "Human-readable name of the OAuth client.",
			},
			"client-uri": {
				type: "string",
				description: "URL of the home page of the client.",
			},
			"grant-types": {
				type: "string",
				array: true,
				description:
					"Array of OAuth grant types the client is allowed to use. `authorization_code` is required; `refresh_token` may be included optionally.",
			},
			"logo-uri": { type: "string", description: "URL of the client's logo." },
			"optional-scopes": {
				type: "string",
				array: true,
				description:
					"Scopes that the authorizing user may decline during consent. Each value must also appear in `scopes`. The scopes `openid`, `offline`, and `offline_access` cannot be optional.",
			},
			"policy-uri": {
				type: "string",
				description: "URL that points to a privacy policy document.",
			},
			"post-logout-redirect-uris": {
				type: "string",
				array: true,
				description: "Array of allowed post-logout redirect URIs.",
			},
			"redirect-uris": {
				type: "string",
				array: true,
				description: "Array of allowed redirect URIs for the client.",
			},
			"response-types": {
				type: "string",
				array: true,
				description:
					"Array of OAuth response types the client is allowed to use.",
			},
			scopes: {
				type: "string",
				array: true,
				description:
					"Array of OAuth scopes the client is allowed to request. Colon-delimited scopes are not accepted. Dot-delimited scopes are validated against available OAuth API scopes; simple identity scopes are allowed. Protocol scopes `offline_access` and `openid` are added or removed automatically based on `grant_types` and `response_types`.",
			},
			"token-endpoint-auth-method": {
				type: "string",
				description:
					"The authentication method the client uses at the token endpoint.",
				choices: ["none", "client_secret_basic", "client_secret_post"],
			},
			"tos-uri": {
				type: "string",
				description: "URL that points to a terms of service document.",
			},
			visibility: {
				type: "string",
				description:
					"Promote the OAuth client from private to public visibility. Only `public` is accepted; demotion to `private` is not supported. Promotion requires a non-empty client name, logo URI, verified client URI host, and at least one non-identity scope.",
				choices: ["public"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Partial update request for an OAuth client. Only include fields you want to update.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <oauth-client-id>",
	describe: "Update OAuth Client",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "iam oauth-clients update",
				classification: {
					safeFlags: ["token-endpoint-auth-method", "visibility", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf iam oauth-clients update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/oauth_clients/${argv["oauth-client-id"] == null ? "<oauth-client-id>" : encodeURIComponent(String(argv["oauth-client-id"]))}`,
						pathParams: {
							"oauth-client-id": String(argv["oauth-client-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										allowed_cors_origins: argv["allowed-cors-origins"],
										client_name: argv["client-name"],
										client_uri: argv["client-uri"],
										grant_types: argv["grant-types"],
										logo_uri: argv["logo-uri"],
										optional_scopes: argv["optional-scopes"],
										policy_uri: argv["policy-uri"],
										post_logout_redirect_uris:
											argv["post-logout-redirect-uris"],
										redirect_uris: argv["redirect-uris"],
										response_types: argv["response-types"],
										scopes: argv["scopes"],
										token_endpoint_auth_method:
											argv["token-endpoint-auth-method"],
										tos_uri: argv["tos-uri"],
										visibility: argv["visibility"],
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
							oauth_client_id: argv["oauth-client-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					allowed_cors_origins: argv["allowed-cors-origins"],
					client_name: argv["client-name"],
					client_uri: argv["client-uri"],
					grant_types: argv["grant-types"],
					logo_uri: argv["logo-uri"],
					optional_scopes: argv["optional-scopes"],
					policy_uri: argv["policy-uri"],
					post_logout_redirect_uris: argv["post-logout-redirect-uris"],
					redirect_uris: argv["redirect-uris"],
					response_types: argv["response-types"],
					scopes: argv["scopes"],
					token_endpoint_auth_method: argv["token-endpoint-auth-method"],
					tos_uri: argv["tos-uri"],
					visibility: argv["visibility"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						oauth_client_id: argv["oauth-client-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
