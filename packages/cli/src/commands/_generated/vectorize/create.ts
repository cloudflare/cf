import operation from "../_operations/vectorize/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/vectorize.ts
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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 vectorize create\n\nCreates and returns a new Vectorize Index."
		),
		{
			"index-config-dimensions": {
				type: "number",
				description: "Specifies the number of dimensions for the index",
			},
			"index-config-metric": {
				type: "string",
				description:
					"Specifies the type of metric to use calculating distance.",
				choices: ["cosine", "euclidean", "dot-product"],
			},
			"index-config-preset": {
				type: "string",
				description: "Specifies the preset to use for the index.",
				choices: [
					"@cf/baai/bge-small-en-v1.5",
					"@cf/baai/bge-base-en-v1.5",
					"@cf/baai/bge-large-en-v1.5",
					"openai/text-embedding-ada-002",
					"cohere/embed-multilingual-v2.0",
				],
			},
			description: {
				type: "string",
				description: "Specifies the description of the index.",
			},
			name: { type: "string", description: "The name field" },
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
			"index-config-dimensions",
			finiteNumber("--index-config-dimensions")
		)
		.conflicts("index-config-dimensions", ["index-config-preset"])
		.implies("index-config-dimensions", ["index-config-metric"])
		.conflicts("index-config-metric", ["index-config-preset"])
		.implies("index-config-metric", ["index-config-dimensions"])
		.conflicts("index-config-preset", [
			"index-config-dimensions",
			"index-config-metric",
		]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create Vectorize Index",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "vectorize create",
				classification: {
					safeFlags: ["index-config-metric", "index-config-preset", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf vectorize create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/vectorize/v2/indexes`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										config: {
											dimensions: argv["index-config-dimensions"],
											metric: argv["index-config-metric"],
											preset: argv["index-config-preset"],
										},
										description: argv["description"],
										name: argv["name"],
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
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					config: {
						dimensions: argv["index-config-dimensions"],
						metric: argv["index-config-metric"],
						preset: argv["index-config-preset"],
					},
					description: argv["description"],
					name: argv["name"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
