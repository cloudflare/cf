import operation from "../../../_operations/radar/cves/capecs/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/radar.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 radar cves capecs get <capec-id>\n\nRetrieves everything MITRE's CAPEC catalog says about an attack pattern, synced weekly. Fields MITRE gives nothing for are left out."
		)
		.positional("capec-id", {
			type: "string",
			description: "CAPEC ID, with or without its \`CAPEC-\` prefix.",
			demandOption: true,
		})
		.option("format", {
			type: "string",
			description: "Format in which results will be returned.",
			choices: ["JSON", "CSV"],
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get <capec-id>",
	describe: "Get CAPEC attack pattern details",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar cves capecs get",
				classification: {
					safeFlags: ["format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					format: argv["format"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ capec_id: argv["capec-id"], ...queryParams },
						{
							command: "cf radar cves capecs get",
							path: "/radar/cves/capecs/{capec_id}",
							pathParams: { capec_id: "capec-id" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { capec_id: argv["capec-id"], ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
