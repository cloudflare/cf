import operation from "../../../_operations/user/load-balancing-analytics/events/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 user load-balancing-analytics events list\n\nList origin health changes."
		),
		{
			page: {
				type: "number",
				description: "Page number of health events, starting at 1.",
				defaultDescription: "1",
			},
			"per-page": {
				type: "number",
				description: "Number of health events per page.",
				defaultDescription: "50",
			},
			until: {
				type: "string",
				description:
					"End date and time of requesting data period in the ISO8601 format.",
			},
			"pool-name": {
				type: "string",
				description: "The name for the pool to filter.",
			},
			"origin-healthy": {
				type: "boolean",
				description:
					"If true, filter events where the origin status is healthy. If false, filter events where the origin status is unhealthy.",
				defaultDescription: "true",
			},
			"pool-id": { type: "string", description: "Pool ID" },
			since: {
				type: "string",
				description:
					"Start date and time of requesting data period in the ISO8601 format.",
			},
			"origin-name": {
				type: "string",
				description: "The name for the origin to filter.",
			},
			"pool-healthy": {
				type: "boolean",
				description:
					"If true, filter events where the pool status is healthy. If false, filter events where the pool status is unhealthy.",
				defaultDescription: "true",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Healthcheck Events",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user load-balancing-analytics events list",
				classification: {
					safeFlags: ["origin-healthy", "pool-healthy", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					per_page: argv["per-page"],
					until: argv["until"],
					pool_name: argv["pool-name"],
					origin_healthy: argv["origin-healthy"],
					pool_id: argv["pool-id"],
					since: argv["since"],
					origin_name: argv["origin-name"],
					pool_healthy: argv["pool-healthy"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf user load-balancing-analytics events list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/user/load_balancing_analytics/events`,
						pathParams: {},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
