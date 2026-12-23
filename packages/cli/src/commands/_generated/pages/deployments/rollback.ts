import operation from "../../_operations/pages/deployments/rollback.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * rollback command
 * @generated from apis/overlays/pages.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 pages deployments rollback <deployment-id>\n\nRoll back production to a previous successful Cloudflare Pages deployment."
			)
			.positional("deployment-id", {
				type: "string",
				description:
					"UUID of the Pages deployment, as returned by deployment list or create operations.",
				demandOption: true,
			}),
		{
			"project-name": {
				type: "string",
				description:
					"Name of the Pages project. Must begin with a lowercase letter or digit and contain only lowercase letters, digits, and hyphens.",
				demandOption: true,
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
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "rollback <deployment-id>",
	describe: "Roll back a Pages deployment",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pages deployments rollback",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf pages deployments rollback",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"project-name": String(argv["project-name"] ?? ""),
							"deployment-id": String(argv["deployment-id"] ?? ""),
						},
						request: client.prepare(operation, {
							account_id: accountId,
							project_name: argv["project-name"],
							deployment_id: argv["deployment-id"],
						}),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation rolls back the production deployment to an earlier deployment.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					client.send(operation, {
						account_id: accountId,
						project_name: argv["project-name"],
						deployment_id: argv["deployment-id"],
					})
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
