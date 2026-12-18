import operation from "../_operations/tenant-custom-nameservers/delete.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * delete command
 * @generated from apis/overlays/tenant-custom-nameservers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 tenant-custom-nameservers delete <custom-ns-id>\n\nDeletes a tenant's custom nameserver."
		)
		.positional("custom-ns-id", {
			type: "string",
			description: "The FQDN of the name server.",
			demandOption: true,
		})
		.option("tenant-id", {
			type: "string",
			description: "Tenant identifier tag.",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("force", {
			type: "boolean",
			alias: "f",
			description: "Skip confirmation (useful in scripts and CI)",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "delete <custom-ns-id>",
	describe: "Delete Tenant Custom Nameserver",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tenant-custom-nameservers delete",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							tenant_id: argv["tenant-id"],
							custom_ns_id: argv["custom-ns-id"],
						},
						{
							command: "cf tenant-custom-nameservers delete",
							path: "/tenants/{tenant_id}/custom_ns/{custom_ns_id}",
							pathParams: {
								tenant_id: "tenant-id",
								custom_ns_id: "custom-ns-id",
							},
						}
					);
					return;
				}
				if (!(await confirmDelete({ force: Boolean(argv.force) }))) {
					return;
				}
				const result = await withProgress(`Deleting`, async () =>
					client.send(operation, {
						tenant_id: argv["tenant-id"],
						custom_ns_id: argv["custom-ns-id"],
					})
				);
				formatOutput(result, { successLabel: `Deleted` });
			}
		),
};

export default command;
