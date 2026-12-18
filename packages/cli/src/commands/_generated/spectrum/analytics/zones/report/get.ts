import operation from "../../../../_operations/spectrum/analytics/zones/report/get.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * get command
 * @generated from apis/overlays/spectrum.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 spectrum analytics zones report get\n\nRetrieves a list of total bandwidth by zone over a given time period."
		)
		.option("since", { type: "string", description: "Since" })
		.option("until", { type: "string", description: "Until" })
		.option("cdn-traffic", {
			type: "boolean",
			description: "Include CDN traffic in the bandwidth aggregation.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "get",
	describe: "Get zones bandwidth report",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "spectrum analytics zones report get",
				classification: {
					safeFlags: ["cdn-traffic", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					since: argv["since"],
					until: argv["until"],
					cdn_traffic: argv["cdn-traffic"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(operation, queryParams, {
						command: "cf spectrum analytics zones report get",
						path: "/user/spectrum_analytics/zones/report",
						pathParams: {},
						query: true,
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
