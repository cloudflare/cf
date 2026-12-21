import operation from "../../_operations/vectorize/vectors/query.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * query command
 * @generated from apis/overlays/vectorize.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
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
				"$0 vectorize vectors query <index-name>\n\nFinds vectors closest to a given vector in an index."
			)
			.positional("index-name", {
				type: "string",
				description: "Index name",
				demandOption: true,
			}),
		{
			filter: {
				type: "string",
				description:
					'A metadata filter expression used to limit nearest neighbor results. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"return-metadata": {
				type: "string",
				description:
					"Whether to return no metadata, indexed metadata or all metadata associated with the closest vectors.",
				choices: ["none", "indexed", "all"],
				defaultDescription: '"none"',
			},
			"return-values": {
				type: "boolean",
				description:
					"Whether to return the values associated with the closest vectors.",
				defaultDescription: "false",
			},
			"top-k": {
				type: "number",
				description: "The number of nearest neighbors to find.",
				defaultDescription: "5",
			},
			vector: {
				type: "string",
				array: true,
				description:
					"The search vector that will be used to find the nearest neighbors.",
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
	).coerce("top-k", finiteNumber("--top-k"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "query <index-name>",
	describe: "Query Vectors",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "vectorize vectors query",
				classification: {
					safeFlags: ["return-metadata", "return-values", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["vector"] === undefined) {
						throw new Error(
							"--vector is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf vectorize vectors query",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/vectorize/v2/indexes/${argv["index-name"] == null ? "<index-name>" : encodeURIComponent(String(argv["index-name"]))}/query`,
						pathParams: { "index-name": String(argv["index-name"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											filter: parseJsonMap(argv["filter"], "filter"),
											returnMetadata: argv["return-metadata"],
											returnValues: argv["return-values"],
											topK: argv["top-k"],
											vector: argv["vector"],
										},
										[["filter"]]
									),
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
					const result = await withProgress(`Loading`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							index_name: argv["index-name"],
						})
					);
					formatOutput(result, { successLabel: `Loaded` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						filter: parseJsonMap(argv["filter"], "filter"),
						returnMetadata: argv["return-metadata"],
						returnValues: argv["return-values"],
						topK: argv["top-k"],
						vector: argv["vector"],
					},
					[["filter"]]
				);
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						index_name: argv["index-name"],
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
