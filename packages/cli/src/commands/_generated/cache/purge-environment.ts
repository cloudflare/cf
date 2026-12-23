import operation from "../_operations/cache/purge-environment.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * purge-environment command
 * @generated from apis/overlays/cache.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getZoneId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 cache purge-environment <environment-id>\n\nDeletes cached content for one environment of the zone. Content cached for the zone's other environments, including production, is not affected. Otherwise this works like `POST /zones/{zone_id}/purge_cache`: the next request for purged content is a cache `MISS`, and the request body takes the same fields. Environments are part of [Version Management](https://developers.cloudflare.com/version-management/). To keep content cached and have Cloudflare revalidate it instead, use `POST /zones/{zone_id}/environments/{environment_id}/invalidate_cache`. Purging by URL (`files`) does not work for environments that select requests by IP address, country, ASN, or threat score, and fails with error `1136`. Use `tags`, `hosts`, `prefixes`, or `purge_everything` for those environments. ### Availability and limits Rate limits and the number of items you can send in one request depend on your plan. See [Purge cache: availability and limits](https://developers.cloudflare.com/cache/how-to/purge-cache/#availability-and-limits)."
			)
			.positional("environment-id", {
				type: "string",
				description: "The environment ID, from Version Management.",
				demandOption: true,
			}),
		{
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "purge-environment <environment-id>",
	describe: "Purge Cached Content by Environment",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cache purge-environment",
				classification: {
					safeFlags: ["dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf cache purge-environment",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
								"environment-id": String(argv["environment-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								zone_id: zoneId,
								environment_id: argv["environment-id"],
							}),
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `This operation deletes the selected content from the environment's cache.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Processing`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							environment_id: argv["environment-id"],
						})
					);
					formatOutput(result, { successLabel: `Done` });
					return;
				}

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf cache purge-environment",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"environment-id": String(argv["environment-id"] ?? ""),
						},
						request: prepareApiRequest(
							client,
							"POST",
							`/zones/${argv.zoneId}/environments/${encodeURIComponent(String(argv["environment-id"]))}/purge_cache`
						),
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `This operation deletes the selected content from the environment's cache.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/zones/${argv.zoneId}/environments/${encodeURIComponent(String(argv["environment-id"]))}/purge_cache`
					)
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
