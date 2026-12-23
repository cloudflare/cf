import operation from "../../_operations/email-security/block-senders/bulk-apply.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-apply command
 * @generated from apis/overlays/email-security.ts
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
			"$0 email-security block-senders bulk-apply\n\nExecutes multiple blocked sender operations atomically: delete, partially update, replace, and create blocked sender patterns in a single request. All four operation arrays (deletes, patches, puts, posts) are required and executed in order. Send empty arrays for unused operations."
		),
		{
			deletes: {
				type: "string",
				description:
					'IDs of the blocked sender patterns to delete. Provide as a JSON array of objects. Shape: [{"id": string}].',
			},
			patches: {
				type: "string",
				description:
					'Partial updates to apply — each entry carries the pattern\'s ID and only the fields to change. Provide as a JSON array of objects. Shape: [({"comments"?: (string | null), "expires_at"?: (string | null), "is_regex"?: boolean, "pattern"?: string, "pattern_type"?: "EMAIL" | "DOMAIN" | "IP" | ...more} & {"id": string})]. ? marks optional keys.',
			},
			posts: {
				type: "string",
				description:
					'Blocked sender patterns to create. Provide as a JSON array of objects. Shape: [{"is_regex": boolean, "pattern": string, "pattern_type": "EMAIL" | "DOMAIN" | "IP" | ...more, "comments"?: (string | null), "expires_at"?: (string | null)}]. ? marks optional keys.',
			},
			puts: {
				type: "string",
				description:
					'Full replacements to apply — each entry carries the pattern\'s ID and every field of its new value. Provide as a JSON array of objects. Shape: [({"is_regex": boolean, "pattern": string, "pattern_type": "EMAIL" | "DOMAIN" | "IP" | ...more, "comments"?: (string | null), "expires_at"?: (string | null)} & {"id": string})]. ? marks optional keys.',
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
	describe: "Batch blocked sender operations",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-security block-senders bulk-apply",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["deletes"] === undefined) {
						throw new Error(
							"--deletes is required (or pass --body with this field set)."
						);
					}
					if (argv["patches"] === undefined) {
						throw new Error(
							"--patches is required (or pass --body with this field set)."
						);
					}
					if (argv["posts"] === undefined) {
						throw new Error(
							"--posts is required (or pass --body with this field set)."
						);
					}
					if (argv["puts"] === undefined) {
						throw new Error(
							"--puts is required (or pass --body with this field set)."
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
							command: "cf email-security block-senders bulk-apply",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
							}),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `This operation may delete the selected blocked sender patterns and stop automatically blocking matching emails based on those rules.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Processing`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Done` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					deletes: parseObjectArray(argv["deletes"], "deletes"),
					patches: parseObjectArray(argv["patches"], "patches"),
					posts: parseObjectArray(argv["posts"], "posts"),
					puts: parseObjectArray(argv["puts"], "puts"),
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf email-security block-senders bulk-apply",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation may delete the selected blocked sender patterns and stop automatically blocking matching emails based on those rules.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
