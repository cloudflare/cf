import operation from "../_operations/hyperdrive/replace.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/hyperdrive.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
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
				"$0 hyperdrive replace <hyperdrive-id>\n\nReplaces and returns the specified Hyperdrive configuration. The request must include the name and complete origin connection details. Omitted caching settings are reset to their defaults, while omitted mTLS settings and origin connection limits are preserved. The integration association is set only during creation and cannot be changed; omit the integration field even when replacing an integration-backed configuration. Use the update operation to modify only selected fields."
			)
			.positional("hyperdrive-id", {
				type: "string",
				description: "The unique identifier of the Hyperdrive configuration.",
				demandOption: true,
			}),
		{
			"caching-disabled": {
				type: "boolean",
				description:
					"Set to true to disable caching of SQL responses. Default is false.",
			},
			"caching-max-age": {
				type: "number",
				description:
					"Specify the maximum duration (in seconds) items should persist in the cache. Defaults to 60 seconds if not specified.",
			},
			"caching-stale-while-revalidate": {
				type: "number",
				description:
					"Specify the number of seconds the cache may serve a stale response. Defaults to 15 seconds if not specified.",
			},
			"mtls-ca-certificate-id": {
				type: "string",
				description:
					"Define CA certificate ID obtained after uploading CA cert.",
			},
			"mtls-certificate-id": {
				type: "string",
				description:
					"Define mTLS certificate ID obtained after uploading client cert.",
			},
			"mtls-sslmode": {
				type: "string",
				description:
					"PostgreSQL accepts `require`, `verify-ca`, and `verify-full`. MySQL accepts `REQUIRED`, `VERIFY_CA`, and `VERIFY_IDENTITY`. The verify modes require a CA certificate; the require modes cannot be used with a CA certificate.",
				choices: [
					"require",
					"verify-ca",
					"verify-full",
					"REQUIRED",
					"VERIFY_CA",
					"VERIFY_IDENTITY",
				],
			},
			name: {
				type: "string",
				description:
					"The name of the Hyperdrive configuration. Used to identify the configuration in the Cloudflare dashboard and API.",
			},
			"origin-database": {
				type: "string",
				description: "Set the name of your origin database.",
			},
			"origin-password": {
				type: "string",
				description:
					"Set the password needed to access your origin database. The API never returns this write-only value.",
			},
			"origin-scheme": {
				type: "string",
				description:
					"Specifies the URL scheme used to connect to your origin database.",
				choices: ["postgres", "postgresql", "mysql"],
			},
			"origin-user": {
				type: "string",
				description: "Set the user of your origin database.",
			},
			"origin-host": {
				type: "string",
				description:
					"Variant descriptions:\n- Defines the publicly reachable hostname or IP of your origin database. Private, loopback, and link-local IP addresses are not allowed.\n- Defines the host (hostname or IP) of your origin database.",
			},
			"origin-port": {
				type: "number",
				description:
					"Defines the port of your origin database. Defaults to 5432 for PostgreSQL or 3306 for MySQL if not specified.",
			},
			"origin-access-client-id": {
				type: "string",
				description:
					"Defines the Client ID of the Access token to use when connecting to the origin database.",
			},
			"origin-access-client-secret": {
				type: "string",
				description:
					"Defines the Client Secret of the Access Token to use when connecting to the origin database. The API never returns this write-only value.",
			},
			"origin-service-id": {
				type: "string",
				description:
					"The identifier of the Workers VPC Service to connect through. Hyperdrive will egress through the specified VPC Service to reach the origin database.",
			},
			"origin-connection-limit": {
				type: "number",
				description:
					"The (soft) maximum number of connections the Hyperdrive is allowed to make to the origin database.\n\nMaximum allowed: 20 for free tier accounts, 100 for paid tier accounts.\nIf not specified, defaults to 20 for free tier and 60 for paid tier.\nCertain Cloudflare-managed origins may be permitted a higher limit.\nContact Cloudflare if you need a higher limit.\n",
			},
			"startup-options": {
				type: "string",
				description:
					'Session variables for connections to the origin database. PostgreSQL interprets values according to the setting\'s type, so string values do not need SQL quotes. For MySQL, wrap string literals in single quotes within the JSON string (for example, `"time_zone": "\'+00:00\'"`).\nDouble an embedded single quote in a MySQL string literal; a backslash is treated as literal data.\nKeys must not be empty. The combined size of all keys and values must not exceed 4 KiB, measured in UTF-8 bytes after JSON decoding.\nOmit to start with no options on create or to preserve existing options on replace or edit.\nA supplied object replaces the entire map; use `{}` to clear it. Null is not accepted for the map or its entries.\nEmpty maps are omitted from responses. Do not include credentials or secrets in this field.\nSuccessful requests that supply startup options can include advisory messages in the top-level `messages` array. Provide as a JSON object. Shape: {"<key>": string}.',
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
		.coerce("caching-max-age", finiteNumber("--caching-max-age"))
		.coerce(
			"caching-stale-while-revalidate",
			finiteNumber("--caching-stale-while-revalidate")
		)
		.coerce("origin-port", finiteNumber("--origin-port"))
		.coerce(
			"origin-connection-limit",
			finiteNumber("--origin-connection-limit")
		)
		.conflicts("origin-host", ["origin-service-id"])
		.conflicts("origin-port", [
			"origin-access-client-id",
			"origin-access-client-secret",
			"origin-service-id",
		])
		.implies("origin-port", ["origin-host"])
		.conflicts("origin-access-client-id", ["origin-port", "origin-service-id"])
		.implies("origin-access-client-id", [
			"origin-host",
			"origin-access-client-secret",
		])
		.conflicts("origin-access-client-secret", [
			"origin-port",
			"origin-service-id",
		])
		.implies("origin-access-client-secret", [
			"origin-host",
			"origin-access-client-id",
		])
		.conflicts("origin-service-id", [
			"origin-host",
			"origin-port",
			"origin-access-client-id",
			"origin-access-client-secret",
		]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <hyperdrive-id>",
	describe: "Replace Hyperdrive",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "hyperdrive replace",
				classification: {
					safeFlags: [
						"caching-disabled",
						"mtls-sslmode",
						"origin-scheme",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name of the Hyperdrive configuration. Used to identify the configuration in the Cloudflare dashboard and API."
						);
					}
					if (argv["origin-database"] === undefined) {
						argv["origin-database"] = await promptForRequiredField(
							"origin-database",
							"Set the name of your origin database."
						);
					}
					if (argv["origin-password"] === undefined) {
						argv["origin-password"] = await promptForRequiredField(
							"origin-password",
							"Set the password needed to access your origin database. The API never returns this write-only value.",
							{ kind: "secret" }
						);
					}
					if (argv["origin-scheme"] === undefined) {
						argv["origin-scheme"] = await promptForRequiredEnumField(
							"origin-scheme",
							"Specifies the URL scheme used to connect to your origin database.",
							["postgres", "postgresql", "mysql"] as const
						);
					}
					if (argv["origin-user"] === undefined) {
						argv["origin-user"] = await promptForRequiredField(
							"origin-user",
							"Set the user of your origin database."
						);
					}
				};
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
							command: "cf hyperdrive replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"hyperdrive-id": String(argv["hyperdrive-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								hyperdrive_id: argv["hyperdrive-id"],
							}),
							sensitiveBodyPaths: [
								["origin", "password"],
								["origin", "access_client_secret"],
							],
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							hyperdrive_id: argv["hyperdrive-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						caching: {
							disabled: argv["caching-disabled"],
							max_age: argv["caching-max-age"],
							stale_while_revalidate: argv["caching-stale-while-revalidate"],
						},
						mtls: {
							ca_certificate_id: argv["mtls-ca-certificate-id"],
							mtls_certificate_id: argv["mtls-certificate-id"],
							sslmode: argv["mtls-sslmode"],
						},
						name: argv["name"],
						origin: {
							database: argv["origin-database"],
							password: argv["origin-password"],
							scheme: argv["origin-scheme"],
							user: argv["origin-user"],
							host: argv["origin-host"],
							port: argv["origin-port"],
							access_client_id: argv["origin-access-client-id"],
							access_client_secret: argv["origin-access-client-secret"],
							service_id: argv["origin-service-id"],
						},
						origin_connection_limit: argv["origin-connection-limit"],
						startup_options: parseJsonMap(
							argv["startup-options"],
							"startup-options"
						),
					},
					[["startup_options"]]
				);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf hyperdrive replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"hyperdrive-id": String(argv["hyperdrive-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							hyperdrive_id: argv["hyperdrive-id"],
						}),
						sensitiveBodyPaths: [
							["origin", "password"],
							["origin", "access_client_secret"],
						],
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						hyperdrive_id: argv["hyperdrive-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
