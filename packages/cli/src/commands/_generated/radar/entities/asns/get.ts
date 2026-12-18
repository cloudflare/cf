import operation from "../../../_operations/radar/entities/asns/get.js";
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
			"$0 radar entities asns get <asn>\n\nRetrieves the requested autonomous system information. (A confidence level below `5` indicates a low level of confidence in the traffic data - normally this happens because Cloudflare has a small amount of traffic from/to this AS). Population estimates come from APNIC (refer to https://labs.apnic.net/?p=526)."
		)
		.positional("asn", {
			type: "string",
			description: "Single Autonomous System Number (ASN) as integer.",
			demandOption: true,
		})
		.option("include-confidence-level", {
			type: "boolean",
			description:
				"Include the traffic data confidence level in the response. Set to `false` to skip it and get a faster response.",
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
	command: "get <asn>",
	describe: "Get AS details by ASN",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar entities asns get",
				classification: {
					safeFlags: ["include-confidence-level", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					includeConfidenceLevel: argv["include-confidence-level"],
					format: argv["format"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ asn: argv["asn"], ...queryParams },
						{
							command: "cf radar entities asns get",
							path: "/radar/entities/asns/{asn}",
							pathParams: { asn: "asn" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { asn: argv["asn"], ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
