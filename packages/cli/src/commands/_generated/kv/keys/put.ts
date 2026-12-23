import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * put command
 * @generated from apis/overlays/kv.ts
 */
import type { Argv, CommandModule } from "yargs";
import { queryString } from "#api";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import {
	finiteNumber,
	formFile,
	readFileForFlag,
} from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 kv keys put <key-name>\n\nWrites a value under the specified key in the Workers KV namespace, creating the key-value pair or replacing its existing value, expiration, and metadata. Send the value as an `application/octet-stream` request body, or use `multipart/form-data` with a `value` part and an optional JSON `metadata` part. Use URL-encoding for special characters (for example, `:`, `!`, `%`) in the key name when constructing the request URL. If neither `expiration` nor `expiration_ttl` is specified, the key-value pair will not expire. If both are set, `expiration_ttl` takes precedence."
			)
			.positional("key-name", {
				type: "string",
				description:
					"A key's name. The name may be at most 512 bytes. All printable, non-whitespace characters are valid. Use percent-encoding to define key names as part of a URL.",
				demandOption: true,
			}),
		{
			"namespace-id": {
				type: "string",
				description: "ID of the Workers KV namespace.",
				demandOption: true,
			},
			expiration: {
				type: "number",
				description:
					"Expires the key at a certain time, measured in number of seconds since the UNIX epoch.",
			},
			"expiration-ttl": {
				type: "number",
				description:
					"Number of seconds until the key expires. Must be at least 60. Takes precedence over `expiration` when both are specified.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "A byte sequence to be stored, up to 25 MiB in length.",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
			metadata: {
				type: "string",
				description: "Associates arbitrary JSON data with a key/value pair.",
			},
		}
	)
		.coerce("expiration", finiteNumber("--expiration"))
		.coerce("expiration-ttl", finiteNumber("--expiration-ttl"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "put <key-name>",
	describe: "Write a key-value pair with optional metadata",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "kv keys put",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					expiration: argv["expiration"],
					expiration_ttl: argv["expiration-ttl"],
				};
				if (
					argv.body === undefined &&
					argv.file === undefined &&
					argv["metadata"] === undefined
				) {
					throw new Error(
						"--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
					);
				}
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv["metadata"] !== undefined) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("value", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("value", argv.body);
					}
					if (argv["metadata"] !== undefined)
						formData.append("metadata", String(argv["metadata"]));
					const qs = queryString(Object.entries(queryParams));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf kv keys put",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"namespace-id": String(argv["namespace-id"] ?? ""),
								"key-name": String(argv["key-name"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					const qs = queryString(Object.entries(queryParams));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf kv keys put",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"namespace-id": String(argv["namespace-id"] ?? ""),
								"key-name": String(argv["key-name"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
								{
									body: fileContent,
									headers: { "Content-Type": "application/octet-stream" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/octet-stream" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					const qs = queryString(Object.entries(queryParams));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf kv keys put",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"namespace-id": String(argv["namespace-id"] ?? ""),
								"key-name": String(argv["key-name"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
								{
									body: bodyData,
									headers: { "Content-Type": "application/octet-stream" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/storage/kv/namespaces/${encodeURIComponent(String(argv["namespace-id"]))}/values/${encodeURIComponent(String(argv["key-name"]))}${qs ? "?" + qs : ""}`,
							{
								body: bodyData,
								headers: { "Content-Type": "application/octet-stream" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
			}
		),
};

export default command;
