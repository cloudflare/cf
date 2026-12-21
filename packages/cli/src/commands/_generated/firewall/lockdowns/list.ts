import operation from "../../_operations/firewall/lockdowns/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/firewall.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 firewall lockdowns list\n\nFetches Zone Lockdown rules. You can filter the results using several optional parameters."
		),
		{
			page: {
				type: "number",
				description: "Page number of paginated results.",
				defaultDescription: "1",
			},
			description: {
				type: "string",
				description:
					"A string to search for in the description of existing rules.",
			},
			"modified-on": {
				type: "string",
				description: "The timestamp of when the rule was last modified.",
			},
			ip: {
				type: "string",
				description: "A single IP address to search for in existing rules.",
			},
			priority: {
				type: "number",
				description:
					"The priority of the rule to control the processing order. A lower number indicates higher priority. If not provided, any rules with a configured priority will be processed before rules without a priority.",
			},
			"uri-search": {
				type: "string",
				description:
					"A single URI to search for in the list of URLs of existing rules.",
			},
			"ip-range-search": {
				type: "string",
				description:
					"A single IP address range to search for in existing rules.",
			},
			"per-page": {
				type: "number",
				description:
					"The maximum number of results per page. You can only set the value to `1` or to a multiple of 5 such as `5`, `10`, `15`, or `20`.",
				defaultDescription: "20",
			},
			"created-on": {
				type: "string",
				description: "The timestamp of when the rule was created.",
			},
			"description-search": {
				type: "string",
				description:
					"A string to search for in the description of existing rules.",
			},
			"ip-search": {
				type: "string",
				description: "A single IP address to search for in existing rules.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("priority", finiteNumber("--priority"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List Zone Lockdown rules",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "firewall lockdowns list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					page: argv["page"],
					description: argv["description"],
					modified_on: argv["modified-on"],
					ip: argv["ip"],
					priority: argv["priority"],
					uri_search: argv["uri-search"],
					ip_range_search: argv["ip-range-search"],
					per_page: argv["per-page"],
					created_on: argv["created-on"],
					description_search: argv["description-search"],
					ip_search: argv["ip-search"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf firewall lockdowns list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/firewall/lockdowns`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { zone_id: zoneId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
