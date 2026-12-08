import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/r2.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 r2 temporary-credentials create\n\nCreates temporary access credentials on a bucket that can be optionally scoped to prefixes or objects. The credentials grant either a permission level or an explicit list of S3 actions. Set `cf-r2-jurisdiction` to the bucket's jurisdiction; without the header the default jurisdiction is used. Credentials created for a non-default jurisdiction only work on that jurisdiction's S3 endpoint."
		)
		.option("cf-r2-jurisdiction", {
			type: "string",
			description:
				"Jurisdiction where objects in this bucket are guaranteed to be stored.",
		})
		.option("actions", {
			type: "string",
			array: true,
			description:
				'S3 actions allowed on the credentials; requests for any other action are denied. For example, `["GetObject", "HeadObject"]` allows reading objects without listing them. Exactly one of `permission` or `actions` must be provided. The parent token must have Object Read & Write permission if any action writes, and Object Read otherwise.',
		})
		.option("bucket", { type: "string", description: "Name of the R2 bucket." })
		.option("objects", {
			type: "string",
			array: true,
			description: "Optional object paths to scope the credentials to.",
		})
		.option("parent-access-key-id", {
			type: "string",
			description:
				"Access key ID of the parent R2 API token. The temporary credentials cannot exceed this token's permissions.",
		})
		.option("permission", {
			type: "string",
			description:
				"Permissions allowed on the credentials. Exactly one of `permission` or `actions` must be provided.",
			choices: [
				"admin-read-write",
				"admin-read-only",
				"object-read-write",
				"object-read-only",
			],
		})
		.coerce("permission", (value) =>
			resolveFileToken(value, "permission", "text")
		)
		.option("prefixes", {
			type: "string",
			array: true,
			description: "Optional prefix paths to scope the credentials to.",
		})
		.option("ttl-seconds", {
			type: "number",
			description:
				"Lifetime of the temporary credentials in seconds, up to 604800 seconds (7 days).",
			default: 900,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create Temporary Access Credentials",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "r2 temporary-credentials create",
				classification: {
					safeFlags: ["permission", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["cf-r2-jurisdiction"] !== undefined)
					headers["cf-r2-jurisdiction"] = String(argv["cf-r2-jurisdiction"]);
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["bucket"] === undefined) {
						argv["bucket"] = await promptForRequiredField(
							"bucket",
							"Name of the R2 bucket."
						);
					}
					if (argv["parent-access-key-id"] === undefined) {
						argv["parent-access-key-id"] = await promptForRequiredField(
							"parent-access-key-id",
							"Access key ID of the parent R2 API token. The temporary credentials cannot exceed this token's permissions."
						);
					}
					if (argv["ttl-seconds"] === undefined) {
						throw new Error(
							"--ttl-seconds is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf r2 temporary-credentials create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/r2/temp-access-credentials`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										actions: argv["actions"],
										bucket: resolveFileToken(
											argv["bucket"] as string | undefined,
											"bucket",
											"text"
										),
										objects: argv["objects"],
										parentAccessKeyId: resolveFileToken(
											argv["parent-access-key-id"] as string | undefined,
											"parent-access-key-id",
											"text"
										),
										permission: argv["permission"],
										prefixes: argv["prefixes"],
										ttlSeconds: argv["ttl-seconds"],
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
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/r2/temp-access-credentials`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["actions"] !== undefined)
					setNestedValue(bodyData, ["actions"], argv["actions"]);
				if (argv["bucket"] !== undefined)
					setNestedValue(
						bodyData,
						["bucket"],
						resolveFileToken(
							argv["bucket"] as string | undefined,
							"bucket",
							"text"
						)
					);
				if (argv["objects"] !== undefined)
					setNestedValue(bodyData, ["objects"], argv["objects"]);
				if (argv["parent-access-key-id"] !== undefined)
					setNestedValue(
						bodyData,
						["parentAccessKeyId"],
						resolveFileToken(
							argv["parent-access-key-id"] as string | undefined,
							"parent-access-key-id",
							"text"
						)
					);
				if (argv["permission"] !== undefined)
					setNestedValue(bodyData, ["permission"], argv["permission"]);
				if (argv["prefixes"] !== undefined)
					setNestedValue(bodyData, ["prefixes"], argv["prefixes"]);
				if (argv["ttl-seconds"] !== undefined)
					setNestedValue(bodyData, ["ttlSeconds"], argv["ttl-seconds"]);
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/r2/temp-access-credentials`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
