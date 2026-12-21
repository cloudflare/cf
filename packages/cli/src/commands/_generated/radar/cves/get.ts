import operation from "../../_operations/radar/cves/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/radar.ts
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
				"$0 radar cves get <cve-id>\n\nRetrieves a CVE from the CVE List and NVD, with its CVSS scores, CWE weaknesses and their CAPEC attack patterns, affected products, references, CISA's KEV entry and SSVC decision, and FIRST's EPSS score. A CVE that isn't published here yet is a 404, whose `errors[0].state` is the CVE Program's state for the ID when known: `RESERVED` until its CNA publishes it, `PUBLISHED` until it is ingested, or `REJECTED`."
			)
			.positional("cve-id", {
				type: "string",
				description: "CVE ID, in any case.",
				demandOption: true,
			}),
		{
			format: {
				type: "string",
				description: "Format in which results will be returned.",
				choices: ["JSON", "CSV"],
			},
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
	command: "get <cve-id>",
	describe: "Get CVE details",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves get",
				classification: {
					safeFlags: ["format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar cves get",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/cves/${argv["cve-id"] == null ? "<cve-id>" : encodeURIComponent(String(argv["cve-id"]))}`,
						pathParams: { "cve-id": String(argv["cve-id"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { cve_id: argv["cve-id"], ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
