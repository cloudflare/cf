import operation from "../../_operations/organization-policies/default-deny/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organization-policies default-deny get <organization-id>\n\nInherited responses omit the ancestor's Account coverage, revision and progress. The revision field describes the selected Org's local policy, or zero when no local policy exists. When the selected Org moved after storing its local policy, the response is read-only with blocked_reason organization_path_changed: it keeps the local state and revision for cleanup (disable or exclusion DELETE) and omits coverage and progress, also when an active ancestor is on the new path. Once the moved local policy is disabled under an active ancestor, the response is inherited from that ancestor with blocked_reason overlapping_policy."
			)
			.positional("organization-id", {
				type: "string",
				description:
					"Lowercase hexadecimal tag of the selected root or Sub-Org.",
				demandOption: true,
			}),
		{
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <organization-id>",
	describe: "Read the default-deny policy and business progress",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organization-policies default-deny get",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organization-policies default-deny get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/organizations/${argv["organization-id"] == null ? "<organization-id>" : encodeURIComponent(String(argv["organization-id"]))}/policies/default-deny`,
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { organization_id: argv["organization-id"] })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
