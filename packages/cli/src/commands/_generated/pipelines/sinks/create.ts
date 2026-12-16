import operation from "../../_operations/pipelines/sinks/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/pipelines.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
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
	return yargs
		.usage("$0 pipelines sinks create\n\nCreate a new Sink.")
		.option("sink-config-account-id", {
			type: "string",
			description:
				"Variant descriptions:\n- Cloudflare Account ID for the bucket\n- Cloudflare Account ID",
		})
		.option("sink-config-bucket", {
			type: "string",
			description:
				"Variant descriptions:\n- R2 Bucket to write to\n- The R2 Bucket that hosts this catalog",
		})
		.option("sink-config-credentials-access-key-id", {
			type: "string",
			description: "Cloudflare Account ID for the bucket",
		})
		.option("sink-config-credentials-secret-access-key", {
			type: "string",
			description: "Cloudflare Account ID for the bucket",
		})
		.option("sink-config-file-naming-prefix", {
			type: "string",
			description: "The prefix to use in file name. i.e prefix-<uuid>.parquet",
		})
		.option("sink-config-file-naming-strategy", {
			type: "string",
			description: "Filename generation strategy.",
			choices: ["serial", "uuid", "uuid_v7", "ulid"],
		})
		.option("sink-config-file-naming-suffix", {
			type: "string",
			description:
				"This will overwrite the default file suffix. i.e .parquet, use with caution",
		})
		.option("sink-config-jurisdiction", {
			type: "string",
			description: "Jurisdiction this bucket is hosted in",
		})
		.option("sink-config-partitioning-time-pattern", {
			type: "string",
			description: "The pattern of the date string",
		})
		.option("sink-config-path", {
			type: "string",
			description: "Subpath within the bucket to write to",
		})
		.option("sink-config-rolling-policy-file-size-bytes", {
			type: "number",
			description: "Files will be rolled after reaching this number of bytes",
		})
		.coerce(
			"sink-config-rolling-policy-file-size-bytes",
			finiteNumber("--sink-config-rolling-policy-file-size-bytes")
		)
		.option("sink-config-rolling-policy-inactivity-seconds", {
			type: "number",
			description:
				"Number of seconds of inactivity to wait before rolling over to a new file",
		})
		.coerce(
			"sink-config-rolling-policy-inactivity-seconds",
			finiteNumber("--sink-config-rolling-policy-inactivity-seconds")
		)
		.option("sink-config-rolling-policy-interval-seconds", {
			type: "number",
			description:
				"Number of seconds to wait before rolling over to a new file",
		})
		.coerce(
			"sink-config-rolling-policy-interval-seconds",
			finiteNumber("--sink-config-rolling-policy-interval-seconds")
		)
		.option("sink-config-namespace", {
			type: "string",
			description: "Table namespace",
		})
		.option("sink-config-table-name", {
			type: "string",
			description: "Table name",
		})
		.option("sink-config-token", {
			type: "string",
			description: "Authentication token",
		})
		.option("format-decimal-encoding", {
			type: "string",
			description: "The format.decimal_encoding field",
			choices: ["number", "string", "bytes"],
		})
		.option("format-timestamp-format", {
			type: "string",
			description: "The format.timestamp_format field",
			choices: ["rfc3339", "unix_millis"],
		})
		.option("format-unstructured", {
			type: "boolean",
			description: "The format.unstructured field",
		})
		.option("format-compression", {
			type: "string",
			description:
				"Variant descriptions:\n- `uncompressed`, `gzip`: Specifies the compression applied to JSON sink output.",
			choices: ["uncompressed", "gzip", "snappy", "zstd", "lz4"],
			defaultDescription: '"uncompressed"',
		})
		.option("format-type", {
			type: "string",
			description: "The format.type field",
			choices: ["json", "parquet"],
		})
		.option("format-row-group-bytes", {
			type: "number",
			description: "The format.row_group_bytes field",
		})
		.coerce("format-row-group-bytes", finiteNumber("--format-row-group-bytes"))
		.option("name", {
			type: "string",
			description: "Defines the name of the Sink.",
		})
		.option("schema-fields", {
			type: "string",
			description:
				'The schema.fields field. Provide as a JSON array of objects. Shape: [(({"type": "int32"} | {"type": "int64"} | {"type": "float32"} | ...more) & {"name": string, "metadata_key"?: (string | null), "required"?: boolean, "sql_name"?: string})]. ? marks optional keys.',
		})
		.option("schema-inferred", {
			type: "boolean",
			description: "The schema.inferred field",
		})
		.option("type", {
			type: "string",
			description: "Specifies the type of sink.",
			choices: ["r2", "r2_data_catalog", "basin_catalog"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.conflicts("sink-config-credentials-access-key-id", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-credentials-access-key-id", [
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-credentials-secret-access-key", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-credentials-secret-access-key", [
			"sink-config-credentials-access-key-id",
		])
		.conflicts("sink-config-file-naming-prefix", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-file-naming-prefix", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-file-naming-strategy", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-file-naming-strategy", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-file-naming-suffix", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-file-naming-suffix", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-jurisdiction", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-jurisdiction", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-partitioning-time-pattern", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-partitioning-time-pattern", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-path", [
			"sink-config-namespace",
			"sink-config-table-name",
			"sink-config-token",
		])
		.implies("sink-config-path", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
		])
		.conflicts("sink-config-namespace", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
			"sink-config-file-naming-prefix",
			"sink-config-file-naming-strategy",
			"sink-config-file-naming-suffix",
			"sink-config-jurisdiction",
			"sink-config-partitioning-time-pattern",
			"sink-config-path",
		])
		.implies("sink-config-namespace", [
			"sink-config-table-name",
			"sink-config-token",
		])
		.conflicts("sink-config-table-name", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
			"sink-config-file-naming-prefix",
			"sink-config-file-naming-strategy",
			"sink-config-file-naming-suffix",
			"sink-config-jurisdiction",
			"sink-config-partitioning-time-pattern",
			"sink-config-path",
		])
		.implies("sink-config-table-name", ["sink-config-token"])
		.conflicts("sink-config-token", [
			"sink-config-credentials-access-key-id",
			"sink-config-credentials-secret-access-key",
			"sink-config-file-naming-prefix",
			"sink-config-file-naming-strategy",
			"sink-config-file-naming-suffix",
			"sink-config-jurisdiction",
			"sink-config-partitioning-time-pattern",
			"sink-config-path",
		])
		.implies("sink-config-token", ["sink-config-table-name"])
		.conflicts("format-decimal-encoding", ["format-row-group-bytes"])
		.conflicts("format-timestamp-format", ["format-row-group-bytes"])
		.conflicts("format-unstructured", ["format-row-group-bytes"])
		.conflicts("format-row-group-bytes", [
			"format-decimal-encoding",
			"format-timestamp-format",
			"format-unstructured",
		])
		.check((argv) => {
			const groupSet = [
				"sink-config-account-id",
				"sink-config-bucket",
				"sink-config-credentials-access-key-id",
				"sink-config-credentials-secret-access-key",
				"sink-config-file-naming-prefix",
				"sink-config-file-naming-strategy",
				"sink-config-file-naming-suffix",
				"sink-config-jurisdiction",
				"sink-config-partitioning-time-pattern",
				"sink-config-path",
				"sink-config-rolling-policy-file-size-bytes",
				"sink-config-rolling-policy-inactivity-seconds",
				"sink-config-rolling-policy-interval-seconds",
				"sink-config-namespace",
				"sink-config-table-name",
				"sink-config-token",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["sink-config-account-id", "sink-config-bucket"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when one of --sink-config-account-id, --sink-config-bucket, --sink-config-credentials-access-key-id, --sink-config-credentials-secret-access-key, --sink-config-file-naming-prefix, --sink-config-file-naming-strategy, --sink-config-file-naming-suffix, --sink-config-jurisdiction, --sink-config-partitioning-time-pattern, --sink-config-path, --sink-config-rolling-policy-file-size-bytes, --sink-config-rolling-policy-inactivity-seconds, --sink-config-rolling-policy-interval-seconds, --sink-config-namespace, --sink-config-table-name, --sink-config-token is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"format-decimal-encoding",
				"format-timestamp-format",
				"format-unstructured",
				"format-compression",
				"format-type",
				"format-row-group-bytes",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["format-type"].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --format-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create Sink",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pipelines sinks create",
				classification: {
					safeFlags: [
						"sink-config-file-naming-strategy",
						"format-decimal-encoding",
						"format-timestamp-format",
						"format-unstructured",
						"format-compression",
						"format-type",
						"schema-inferred",
						"type",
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
							"Defines the name of the Sink."
						);
					}
					if (argv["type"] === undefined) {
						argv["type"] = await promptForRequiredEnumField(
							"type",
							"Specifies the type of sink.",
							["r2", "r2_data_catalog", "basin_catalog"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf pipelines sinks create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/pipelines/v1/sinks`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										config: {
											account_id: argv["sink-config-account-id"],
											bucket: argv["sink-config-bucket"],
											credentials: {
												access_key_id:
													argv["sink-config-credentials-access-key-id"],
												secret_access_key:
													argv["sink-config-credentials-secret-access-key"],
											},
											file_naming: {
												prefix: argv["sink-config-file-naming-prefix"],
												strategy: argv["sink-config-file-naming-strategy"],
												suffix: argv["sink-config-file-naming-suffix"],
											},
											jurisdiction: argv["sink-config-jurisdiction"],
											partitioning: {
												time_pattern:
													argv["sink-config-partitioning-time-pattern"],
											},
											path: argv["sink-config-path"],
											rolling_policy: {
												file_size_bytes:
													argv["sink-config-rolling-policy-file-size-bytes"],
												inactivity_seconds:
													argv["sink-config-rolling-policy-inactivity-seconds"],
												interval_seconds:
													argv["sink-config-rolling-policy-interval-seconds"],
											},
											namespace: argv["sink-config-namespace"],
											table_name: argv["sink-config-table-name"],
											token: argv["sink-config-token"],
										},
										format: {
											decimal_encoding: argv["format-decimal-encoding"],
											timestamp_format: argv["format-timestamp-format"],
											unstructured: argv["format-unstructured"],
											compression: argv["format-compression"],
											type: argv["format-type"],
											row_group_bytes: argv["format-row-group-bytes"],
										},
										name: argv["name"],
										schema: {
											fields: parseObjectArray(
												argv["schema-fields"],
												"schema-fields"
											),
											inferred: argv["schema-inferred"],
										},
										type: argv["type"],
									}),
						sensitiveBodyPaths: [
							["config", "credentials", "secret_access_key"],
							["config", "token"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					config: {
						account_id: argv["sink-config-account-id"],
						bucket: argv["sink-config-bucket"],
						credentials: {
							access_key_id: argv["sink-config-credentials-access-key-id"],
							secret_access_key:
								argv["sink-config-credentials-secret-access-key"],
						},
						file_naming: {
							prefix: argv["sink-config-file-naming-prefix"],
							strategy: argv["sink-config-file-naming-strategy"],
							suffix: argv["sink-config-file-naming-suffix"],
						},
						jurisdiction: argv["sink-config-jurisdiction"],
						partitioning: {
							time_pattern: argv["sink-config-partitioning-time-pattern"],
						},
						path: argv["sink-config-path"],
						rolling_policy: {
							file_size_bytes:
								argv["sink-config-rolling-policy-file-size-bytes"],
							inactivity_seconds:
								argv["sink-config-rolling-policy-inactivity-seconds"],
							interval_seconds:
								argv["sink-config-rolling-policy-interval-seconds"],
						},
						namespace: argv["sink-config-namespace"],
						table_name: argv["sink-config-table-name"],
						token: argv["sink-config-token"],
					},
					format: {
						decimal_encoding: argv["format-decimal-encoding"],
						timestamp_format: argv["format-timestamp-format"],
						unstructured: argv["format-unstructured"],
						compression: argv["format-compression"],
						type: argv["format-type"],
						row_group_bytes: argv["format-row-group-bytes"],
					},
					name: argv["name"],
					schema: {
						fields: parseObjectArray(argv["schema-fields"], "schema-fields"),
						inferred: argv["schema-inferred"],
					},
					type: argv["type"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
