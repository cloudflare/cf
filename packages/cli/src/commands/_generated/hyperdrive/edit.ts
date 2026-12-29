import operation from "../_operations/hyperdrive/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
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
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 hyperdrive edit <hyperdrive-id>\n\nUpdates and returns the specified fields of the Hyperdrive configuration. Custom caching settings are not kept if caching is disabled. For an integration-backed configuration, the integration association is preserved but cannot be changed; omit the integration field."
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
					"The name of the Hyperdrive configuration. Used to identify the configuration in the Cloudflare dashboard and API. An empty value leaves the name unchanged.",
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
		.coerce(
			"origin-connection-limit",
			finiteNumber("--origin-connection-limit")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <hyperdrive-id>",
	describe: "Update Hyperdrive",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "hyperdrive edit",
				classification: {
					safeFlags: ["caching-disabled", "mtls-sslmode", "dry-run"],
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
							command: "cf hyperdrive edit",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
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
						command: "cf hyperdrive edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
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
