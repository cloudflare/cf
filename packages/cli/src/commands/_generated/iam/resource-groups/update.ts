import operation from "../../_operations/iam/resource-groups/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/iam.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 iam resource-groups update <resource-group-id>\n\nModify an existing resource group."
		)
		.positional("resource-group-id", {
			type: "string",
			description: "Resource Group identifier tag.",
			demandOption: true,
		})
		.option("name", {
			type: "string",
			description: "Name of the resource group",
		})
		.option("scope-objects", {
			type: "string",
			description:
				'A list of scope objects for additional context. The number of Scope objects should not be zero. Provide as a JSON array of objects. Shape: [{"key": unknown}].',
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
	command: "update <resource-group-id>",
	describe: "Update Resource Group",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "iam resource-groups update",
				classification: {
					safeFlags: ["dry-run"],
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								resource_group_id: argv["resource-group-id"],
							},
							{
								command: "cf iam resource-groups update",
								path: "/accounts/{account_id}/iam/resource_groups/{resource_group_id}",
								pathParams: { resource_group_id: "resource-group-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							resource_group_id: argv["resource-group-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					name: argv["name"],
					scope: {
						objects: parseObjectArray(argv["scope-objects"], "scope-objects"),
					},
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							resource_group_id: argv["resource-group-id"],
						},
						{
							command: "cf iam resource-groups update",
							path: "/accounts/{account_id}/iam/resource_groups/{resource_group_id}",
							pathParams: { resource_group_id: "resource-group-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						resource_group_id: argv["resource-group-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
