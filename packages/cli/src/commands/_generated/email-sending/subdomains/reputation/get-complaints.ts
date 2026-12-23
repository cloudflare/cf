import operation from "../../../_operations/email-sending/subdomains/reputation/get-complaints.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get-complaints command
 * @generated from apis/overlays/email-sending.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 email-sending subdomains reputation get-complaints <subdomain-id>\n\nReturns the matched complaint count for a sending subdomain in a half-open time window of up to seven days."
			)
			.positional("subdomain-id", {
				type: "string",
				description: "Sending subdomain identifier.",
				demandOption: true,
			}),
		{
			"start-at": {
				type: "string",
				description: "Start at",
				demandOption: true,
			},
			"end-at": { type: "string", description: "End at", demandOption: true },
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
	command: "get-complaints <subdomain-id>",
	describe: "Get sending subdomain complaint count",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "email-sending subdomains reputation get-complaints",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					start_at: argv["start-at"],
					end_at: argv["end-at"],
				};
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf email-sending subdomains reputation get-complaints",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"subdomain-id": String(argv["subdomain-id"] ?? ""),
						},
						request: client.prepare(operation, {
							zone_id: zoneId,
							subdomain_id: argv["subdomain-id"],
							...queryParams,
						}),
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						zone_id: zoneId,
						subdomain_id: argv["subdomain-id"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
