import operation from "../../../../_operations/zero-trust/cws/tenant-structures/nodes/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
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
				"$0 zero-trust cws tenant-structures nodes update <node-id>\n\nUpdates the node's display name or parent while preserving its immutable identity fields."
			)
			.positional("node-id", {
				type: "string",
				description: "ID of the node to update",
				demandOption: true,
			}),
		{
			"structure-id": {
				type: "string",
				description: "ID of the parent tenant structure",
				demandOption: true,
			},
			name: { type: "string", description: "Full replacement display name." },
			"native-id": {
				type: "string",
				description:
					"Cloud-native identifier. Must match the existing immutable value.",
			},
			"node-kind": {
				type: "string",
				description:
					"Position in the tree. Must match the existing immutable value.",
			},
			parent: {
				type: "string",
				description: "Full replacement parent native ID; omit for the root.",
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
	command: "update <node-id>",
	describe: "Update a tenant node",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws tenant-structures nodes update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["native-id"] === undefined) {
						argv["native-id"] = await promptForRequiredField(
							"native-id",
							"Cloud-native identifier. Must match the existing immutable value."
						);
					}
					if (argv["node-kind"] === undefined) {
						argv["node-kind"] = await promptForRequiredField(
							"node-kind",
							"Position in the tree. Must match the existing immutable value."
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
							command: "cf zero-trust cws tenant-structures nodes update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"structure-id": String(argv["structure-id"] ?? ""),
								"node-id": String(argv["node-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								structure_id: argv["structure-id"],
								node_id: argv["node-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							structure_id: argv["structure-id"],
							node_id: argv["node-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					name: argv["name"],
					native_id: argv["native-id"],
					node_kind: argv["node-kind"],
					parent: argv["parent"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust cws tenant-structures nodes update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"structure-id": String(argv["structure-id"] ?? ""),
							"node-id": String(argv["node-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							structure_id: argv["structure-id"],
							node_id: argv["node-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						structure_id: argv["structure-id"],
						node_id: argv["node-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
