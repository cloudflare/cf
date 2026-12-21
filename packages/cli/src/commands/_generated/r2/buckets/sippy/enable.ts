import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * enable command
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
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 r2 buckets sippy enable <bucket-name>\n\nConfigures and enables Sippy on-demand migration for an R2 bucket. When a requested object is missing from R2, Sippy serves it from the configured source storage provider and copies it to R2."
			)
			.positional("bucket-name", {
				type: "string",
				description: "Name of the bucket.",
				demandOption: true,
			}),
		{
			"cf-r2-jurisdiction": {
				type: "string",
				description:
					"Jurisdiction where objects in this bucket are guaranteed to be stored.",
				defaultDescription: '"default"',
			},
			"destination-access-key-id": {
				type: "string",
				description:
					'ID of a Cloudflare API token.\nThis is the value labelled "Access Key ID" when creating an API.\ntoken from the [R2 dashboard](https://dash.cloudflare.com/?to=/:account/r2/api-tokens).\n\nSippy will use this token when writing objects to R2, so it is\nbest to scope this token to the bucket you\'re enabling Sippy for.',
			},
			"destination-provider": {
				type: "string",
				description: "The destination.provider field",
				choices: ["r2"],
			},
			"destination-secret-access-key": {
				type: "string",
				description:
					'Value of a Cloudflare API token.\nThis is the value labelled "Secret Access Key" when creating an API.\ntoken from the [R2 dashboard](https://dash.cloudflare.com/?to=/:account/r2/api-tokens).\n\nSippy will use this token when writing objects to R2, so it is\nbest to scope this token to the bucket you\'re enabling Sippy for.',
			},
			"source-access-key-id": {
				type: "string",
				description:
					"Access Key ID of an IAM credential (ideally scoped to a single S3 bucket).",
			},
			"source-bucket": {
				type: "string",
				description:
					"Variant descriptions:\n- Name of the AWS S3 bucket. 3-255 characters of letters, digits, `.`, `_` and `-`, starting and ending with a letter or digit, with no adjacent periods.\n- Name of the GCS bucket. Lowercase letters, digits, `.`, `_` and `-`, starting and ending with a letter or digit, with no adjacent periods; at least 3 and at most 63 characters, or 222 characters for dot-separated names with labels of at most 63 characters.",
			},
			"source-provider": {
				type: "string",
				description: "The source.provider field",
				choices: ["aws", "gcs", "s3", "azure"],
			},
			"source-region": {
				type: "string",
				description:
					"AWS region containing the source S3 bucket, in AWS region format (for example `us-east-1`).",
			},
			"source-secret-access-key": {
				type: "string",
				description:
					"Secret Access Key of an IAM credential (ideally scoped to a single S3 bucket).",
			},
			"source-client-email": {
				type: "string",
				description:
					"Client email of an IAM credential (ideally scoped to a single GCS bucket).",
			},
			"source-private-key": {
				type: "string",
				description:
					"Private Key of an IAM credential (ideally scoped to a single GCS bucket).",
			},
			"source-bucket-url": {
				type: "string",
				description:
					"URL to the S3-compatible API of the bucket.\nMust be an `https://` URL. It must not contain credentials, a\nquery string or a fragment, and its hostname must not be an R2\nor Cloudflare-internal host, `localhost`, a\n`.local`/`.localdomain`/`.internal`/`.arpa` name, a\nsingle-label name, or a\nprivate, loopback, link-local or reserved IP address literal.\nA URL containing `cloudflarestorage.com` anywhere is also\nrejected. Hostnames are not resolved during validation.\nRedirects from the source are only followed to URLs that meet\nthe same rules.\n",
			},
			"source-account-key": {
				type: "string",
				description:
					"Access key for the Azure Storage account. Mutually exclusive with sasToken.",
			},
			"source-account-name": {
				type: "string",
				description:
					"Name of the Azure Storage account. 3-24 lowercase letters and digits.",
			},
			"source-container": {
				type: "string",
				description:
					"Name of the Azure Blob Storage container. 3-63 lowercase letters, digits and single hyphens, starting and ending with a letter or digit, or one of `$root`, `$web`, `$logs`.",
			},
			"source-sas-token": {
				type: "string",
				description:
					"Shared Access Signature token for the Azure Storage account. Mutually exclusive with accountKey.",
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
	command: "enable <bucket-name>",
	describe: "Enable Sippy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "r2 buckets sippy enable",
				classification: {
					safeFlags: ["destination-provider", "source-provider", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["cf-r2-jurisdiction"] !== undefined)
					headers["cf-r2-jurisdiction"] = String(argv["cf-r2-jurisdiction"]);
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf r2 buckets sippy enable",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/r2/buckets/${argv["bucket-name"] == null ? "<bucket-name>" : encodeURIComponent(String(argv["bucket-name"]))}/sippy`,
						pathParams: { "bucket-name": String(argv["bucket-name"] ?? "") },
						headers: Object.keys(headers).length > 0 ? headers : undefined,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										destination: {
											accessKeyId: argv["destination-access-key-id"],
											provider: argv["destination-provider"],
											secretAccessKey: argv["destination-secret-access-key"],
										},
										source: {
											accessKeyId: argv["source-access-key-id"],
											bucket: argv["source-bucket"],
											provider: argv["source-provider"],
											region: argv["source-region"],
											secretAccessKey: argv["source-secret-access-key"],
											clientEmail: argv["source-client-email"],
											privateKey: argv["source-private-key"],
											bucketUrl: argv["source-bucket-url"],
											accountKey: argv["source-account-key"],
											accountName: argv["source-account-name"],
											container: argv["source-container"],
											sasToken: argv["source-sas-token"],
										},
									}),
						sensitiveBodyPaths: [
							["destination", "secretAccessKey"],
							["source", "secretAccessKey"],
							["source", "privateKey"],
							["source", "accountKey"],
							["source", "sasToken"],
						],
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
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/sippy`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["destination-access-key-id"] !== undefined)
					setNestedValue(
						bodyData,
						["destination", "accessKeyId"],
						argv["destination-access-key-id"]
					);
				if (argv["destination-provider"] !== undefined)
					setNestedValue(
						bodyData,
						["destination", "provider"],
						argv["destination-provider"]
					);
				if (argv["destination-secret-access-key"] !== undefined)
					setNestedValue(
						bodyData,
						["destination", "secretAccessKey"],
						argv["destination-secret-access-key"]
					);
				if (argv["source-access-key-id"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "accessKeyId"],
						argv["source-access-key-id"]
					);
				if (argv["source-bucket"] !== undefined)
					setNestedValue(bodyData, ["source", "bucket"], argv["source-bucket"]);
				if (argv["source-provider"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "provider"],
						argv["source-provider"]
					);
				if (argv["source-region"] !== undefined)
					setNestedValue(bodyData, ["source", "region"], argv["source-region"]);
				if (argv["source-secret-access-key"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "secretAccessKey"],
						argv["source-secret-access-key"]
					);
				if (argv["source-client-email"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "clientEmail"],
						argv["source-client-email"]
					);
				if (argv["source-private-key"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "privateKey"],
						argv["source-private-key"]
					);
				if (argv["source-bucket-url"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "bucketUrl"],
						argv["source-bucket-url"]
					);
				if (argv["source-account-key"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "accountKey"],
						argv["source-account-key"]
					);
				if (argv["source-account-name"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "accountName"],
						argv["source-account-name"]
					);
				if (argv["source-container"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "container"],
						argv["source-container"]
					);
				if (argv["source-sas-token"] !== undefined)
					setNestedValue(
						bodyData,
						["source", "sasToken"],
						argv["source-sas-token"]
					);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/r2/buckets/${encodeURIComponent(String(argv["bucket-name"]))}/sippy`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
