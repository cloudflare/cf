import operation from "../_operations/pipelines/legacy-update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * legacy-update command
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
				"$0 pipelines legacy-update <pipeline-name>\n\n[DEPRECATED] Update an existing pipeline. Use the new /pipelines/v1/pipelines endpoint instead."
			)
			.positional("pipeline-name", {
				type: "string",
				description: "Defines the name of the pipeline.",
				demandOption: true,
			}),
		{
			"destination-batch-max-bytes": {
				type: "number",
				description: "Specifies rough maximum size of files.",
			},
			"destination-batch-max-duration-s": {
				type: "number",
				description: "Specifies duration to wait to aggregate batches files.",
			},
			"destination-batch-max-rows": {
				type: "number",
				description: "Specifies rough maximum number of rows per file.",
			},
			"destination-compression-type": {
				type: "string",
				description: "Specifies the desired compression algorithm and format.",
				choices: ["none", "gzip", "deflate"],
			},
			"destination-credentials-access-key-id": {
				type: "string",
				description: "Specifies the R2 Bucket Access Key Id.",
			},
			"destination-credentials-endpoint": {
				type: "string",
				description: "Specifies the R2 Endpoint.",
			},
			"destination-credentials-secret-access-key": {
				type: "string",
				description: "Specifies the R2 Bucket Secret Access Key.",
			},
			"destination-format": {
				type: "string",
				description: "Specifies the format of data to deliver.",
				choices: ["json"],
			},
			"destination-path-bucket": {
				type: "string",
				description: "Specifies the R2 Bucket to store files.",
			},
			"destination-path-filename": {
				type: "string",
				description: "Specifies the name pattern to for individual data files.",
			},
			"destination-path-filepath": {
				type: "string",
				description: "Specifies the name pattern for directory.",
			},
			"destination-path-prefix": {
				type: "string",
				description: "Specifies the base directory within the bucket.",
			},
			"destination-type": {
				type: "string",
				description: "Specifies the type of destination.",
				choices: ["r2"],
			},
			name: {
				type: "string",
				description: "Defines the name of the pipeline.",
			},
			source: {
				type: "string",
				description:
					'The source field. Provide as a JSON array of objects. Shape: [({"format": "json", "type": string, "authentication"?: boolean, "cors"?: {...}} | {"format": "json", "type": string})]. ? marks optional keys.',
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
		.coerce(
			"destination-batch-max-bytes",
			finiteNumber("--destination-batch-max-bytes")
		)
		.coerce(
			"destination-batch-max-duration-s",
			finiteNumber("--destination-batch-max-duration-s")
		)
		.coerce(
			"destination-batch-max-rows",
			finiteNumber("--destination-batch-max-rows")
		)
		.check((argv) => {
			const groupSet = [
				"destination-credentials-access-key-id",
				"destination-credentials-endpoint",
				"destination-credentials-secret-access-key",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"destination-credentials-access-key-id",
					"destination-credentials-endpoint",
					"destination-credentials-secret-access-key",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --destination-credentials-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "legacy-update <pipeline-name>",
	describe: "[DEPRECATED] Update Pipeline",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pipelines legacy-update",
				classification: {
					safeFlags: [
						"destination-compression-type",
						"destination-format",
						"destination-type",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["destination-format"] === undefined) {
						argv["destination-format"] = await promptForRequiredEnumField(
							"destination-format",
							"Specifies the format of data to deliver.",
							["json"] as const
						);
					}
					if (argv["destination-path-bucket"] === undefined) {
						argv["destination-path-bucket"] = await promptForRequiredField(
							"destination-path-bucket",
							"Specifies the R2 Bucket to store files."
						);
					}
					if (argv["destination-type"] === undefined) {
						argv["destination-type"] = await promptForRequiredEnumField(
							"destination-type",
							"Specifies the type of destination.",
							["r2"] as const
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Defines the name of the pipeline."
						);
					}
					if (argv["source"] === undefined) {
						throw new Error(
							"--source is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf pipelines legacy-update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/pipelines/${argv["pipeline-name"] == null ? "<pipeline-name>" : encodeURIComponent(String(argv["pipeline-name"]))}`,
						pathParams: {
							"pipeline-name": String(argv["pipeline-name"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										destination: {
											batch: {
												max_bytes: argv["destination-batch-max-bytes"],
												max_duration_s:
													argv["destination-batch-max-duration-s"],
												max_rows: argv["destination-batch-max-rows"],
											},
											compression: {
												type: argv["destination-compression-type"],
											},
											credentials: {
												access_key_id:
													argv["destination-credentials-access-key-id"],
												endpoint: argv["destination-credentials-endpoint"],
												secret_access_key:
													argv["destination-credentials-secret-access-key"],
											},
											format: argv["destination-format"],
											path: {
												bucket: argv["destination-path-bucket"],
												filename: argv["destination-path-filename"],
												filepath: argv["destination-path-filepath"],
												prefix: argv["destination-path-prefix"],
											},
											type: argv["destination-type"],
										},
										name: argv["name"],
										source: parseObjectArray(argv["source"], "source"),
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
							pipeline_name: argv["pipeline-name"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					destination: {
						batch: {
							max_bytes: argv["destination-batch-max-bytes"],
							max_duration_s: argv["destination-batch-max-duration-s"],
							max_rows: argv["destination-batch-max-rows"],
						},
						compression: {
							type: argv["destination-compression-type"],
						},
						credentials: {
							access_key_id: argv["destination-credentials-access-key-id"],
							endpoint: argv["destination-credentials-endpoint"],
							secret_access_key:
								argv["destination-credentials-secret-access-key"],
						},
						format: argv["destination-format"],
						path: {
							bucket: argv["destination-path-bucket"],
							filename: argv["destination-path-filename"],
							filepath: argv["destination-path-filepath"],
							prefix: argv["destination-path-prefix"],
						},
						type: argv["destination-type"],
					},
					name: argv["name"],
					source: parseObjectArray(argv["source"], "source"),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						pipeline_name: argv["pipeline-name"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
