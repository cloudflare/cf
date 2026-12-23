import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/api-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getZoneId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseObjectArray,
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 api-security session-identifier replace\n\nReplaces the fields a zone uses to identify sessions. The fields are replaced as one list, since their order matters. Send `If-Match` with the ETag you read to update only if the fields are still the ones you read, or `If-None-Match: *` to only set fields on a zone that has none. Each update resets the zone's rate limiting recommendations, and new ones can take 24 hours or more to appear."
		),
		{
			"if-match": {
				type: "string",
				description:
					"Writes only if the zone's fields are still the ones this ETag came with, or, with `*`, if\nthe zone has fields. Otherwise the request fails with `412`.",
			},
			"if-none-match": {
				type: "string",
				description:
					"With `*`, writes only if the zone has no fields. With an ETag, writes only if the zone's\nfields are no longer the ones this ETag came with. Otherwise the request fails with `412`.",
			},
			fields: {
				type: "string",
				description:
					'The fields to use, in order. Each header, cookie or claim can appear only once. Provide as a JSON array of objects. Shape: [({"name": string, "type": "header" | "cookie"} | {"claim": string, "sources": [{...}], "type": "jwt_claim"})].',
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
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace",
	describe: "Update the session identifier",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "api-security session-identifier replace",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["if-match"] !== undefined)
					headers["If-Match"] = String(argv["if-match"]);
				if (argv["if-none-match"] !== undefined)
					headers["If-None-Match"] = String(argv["if-none-match"]);
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["fields"] === undefined) {
						throw new Error(
							"--fields is required (or pass --body with this field set)."
						);
					}
				};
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
							command: "cf api-security session-identifier replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/zones/${argv.zoneId}/session_identifier`,
								{
									body: bodyData,
									headers:
										Object.keys(headers).length > 0 ? headers : undefined,
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/zones/${argv.zoneId}/session_identifier`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["fields"] !== undefined)
					setNestedValue(
						bodyData,
						["fields"],
						parseObjectArray(argv["fields"], "fields")
					);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf api-security session-identifier replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						request: prepareApiRequest(
							client,
							"PUT",
							`/zones/${argv.zoneId}/session_identifier`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/zones/${argv.zoneId}/session_identifier`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
