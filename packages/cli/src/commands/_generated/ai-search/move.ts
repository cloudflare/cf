import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * move command
 * @generated from apis/overlays/ai-search.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ai-search move <instance-id>\n\nMoves an instance from its current namespace to the specified target namespace. Use 'default' with --destination-namespace to move the instance back to the default namespace. Fails with 400 if the target namespace already has an instance with the same id (ids must be unique within a namespace — the same id can exist in different namespaces)."
			)
			.positional("instance-id", {
				type: "string",
				description: "AI Search instance ID.",
				demandOption: true,
			}),
		{
			"source-namespace": {
				type: "string",
				description: "Namespace currently containing the instance.",
				demandOption: true,
			},
			"destination-namespace": {
				type: "string",
				description: "Namespace to move the instance into.",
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
	command: "move <instance-id>",
	describe: "Move an instance to a different namespace.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-search move",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["destination-namespace"] === undefined) {
						argv["destination-namespace"] = await promptForRequiredField(
							"destination-namespace",
							"Namespace to move the instance into."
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
							command: "cf ai-search move",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PATCH",
							pathParams: {
								"source-namespace": String(argv["source-namespace"] ?? ""),
								"instance-id": String(argv["instance-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PATCH",
								`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["source-namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
								{ body: bodyData }
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["source-namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["destination-namespace"] !== undefined)
					setNestedValue(
						bodyData,
						["new_namespace"],
						argv["destination-namespace"]
					);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf ai-search move",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						pathParams: {
							"source-namespace": String(argv["source-namespace"] ?? ""),
							"instance-id": String(argv["instance-id"] ?? ""),
						},
						request: prepareApiRequest(
							client,
							"PATCH",
							`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["source-namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
							{ body: bodyData }
						),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PATCH",
						`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["source-namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
