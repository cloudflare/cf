import operation from "../_operations/tenant-custom-nameservers/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/tenant-custom-nameservers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 tenant-custom-nameservers create <tenant-id>\n\nAdds a custom nameserver for a tenant."
			)
			.positional("tenant-id", {
				type: "string",
				description: "Tenant identifier tag.",
				demandOption: true,
			}),
		{
			"ns-name": {
				type: "string",
				description: "The FQDN of the name server.",
			},
			"ns-set": {
				type: "number",
				description: "The number of the set that this name server belongs to.",
				defaultDescription: "1",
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
	).coerce("ns-set", finiteNumber("--ns-set"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <tenant-id>",
	describe: "Add Tenant Custom Nameserver",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "tenant-custom-nameservers create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["ns-name"] === undefined) {
						argv["ns-name"] = await promptForRequiredField(
							"ns-name",
							"The FQDN of the name server."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf tenant-custom-nameservers create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "tenant-id": String(argv["tenant-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								tenant_id: argv["tenant-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							tenant_id: argv["tenant-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					ns_name: argv["ns-name"],
					ns_set: argv["ns-set"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf tenant-custom-nameservers create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "tenant-id": String(argv["tenant-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							tenant_id: argv["tenant-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						tenant_id: argv["tenant-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
