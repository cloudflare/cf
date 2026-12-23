import operation from "../../../../_operations/zero-trust/cws/tenant-structures/nodes/bulk-apply.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-apply command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust cws tenant-structures nodes bulk-apply\n\nAtomically validates and applies 1 to 500 unordered node operations. Creates may reference new parents but cannot reuse a native_id deleted in the same batch. Maximum body size: 1 MiB."
		),
		{
			"structure-id": {
				type: "string",
				description: "ID of the parent tenant structure",
				demandOption: true,
			},
			creates: {
				type: "string",
				description:
					'Nodes to create; parents may be created elsewhere in this request. Provide as a JSON array of objects. Shape: [{"native_id": string, "node_kind": string, "name"?: string, "parent"?: string}]. ? marks optional keys.',
			},
			deletes: {
				type: "string",
				description:
					'Nodes to delete; every descendant that will not be reparented must also be deleted. Provide as a JSON array of objects. Shape: [{"id": string}].',
			},
			updates: {
				type: "string",
				description:
					'Nodes whose mutable fields should be fully replaced. Provide as a JSON array of objects. Shape: [{"id": string, "name"?: string, "parent"?: string}]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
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
	command: "bulk-apply",
	describe: "Apply a batch of tenant node mutations",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws tenant-structures nodes bulk-apply",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["creates"] === undefined) {
						throw new Error(
							"--creates is required (or pass --body with this field set)."
						);
					}
					if (argv["deletes"] === undefined) {
						throw new Error(
							"--deletes is required (or pass --body with this field set)."
						);
					}
					if (argv["updates"] === undefined) {
						throw new Error(
							"--updates is required (or pass --body with this field set)."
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
							command: "cf zero-trust cws tenant-structures nodes bulk-apply",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"structure-id": String(argv["structure-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								structure_id: argv["structure-id"],
							}),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `Apply this tenant node batch?`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Processing`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							structure_id: argv["structure-id"],
						})
					);
					formatOutput(result, { successLabel: `Done` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					creates: parseObjectArray(argv["creates"], "creates"),
					deletes: parseObjectArray(argv["deletes"], "deletes"),
					updates: parseObjectArray(argv["updates"], "updates"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust cws tenant-structures nodes bulk-apply",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "structure-id": String(argv["structure-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							structure_id: argv["structure-id"],
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `Apply this tenant node batch?`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						structure_id: argv["structure-id"],
					})
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
