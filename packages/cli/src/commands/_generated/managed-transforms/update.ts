import operation from "../_operations/managed-transforms/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/managed-transforms.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 managed-transforms update\n\nUpdates the enabled state of one or more Managed Transforms for a zone. Returns the available Managed Transforms and their updated state, grouped by request and response headers."
		),
		{
			"managed-request-headers": {
				type: "string",
				description:
					'The list of Managed Request Transforms. Provide as a JSON array of objects. Shape: [({"enabled": boolean, "id": string} & {"id"?: string})]. ? marks optional keys.',
			},
			"managed-response-headers": {
				type: "string",
				description:
					'The list of Managed Response Transforms. Provide as a JSON array of objects. Shape: [({"enabled": boolean, "id": string} & {"id"?: string})]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). A Managed Transforms patch object. Both fields are optional; only the sections provided will be updated.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update Managed Transforms",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "managed-transforms update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf managed-transforms update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/managed_headers`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										managed_request_headers: parseObjectArray(
											argv["managed-request-headers"],
											"managed-request-headers"
										),
										managed_response_headers: parseObjectArray(
											argv["managed-response-headers"],
											"managed-response-headers"
										),
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					managed_request_headers: parseObjectArray(
						argv["managed-request-headers"],
						"managed-request-headers"
					),
					managed_response_headers: parseObjectArray(
						argv["managed-response-headers"],
						"managed-response-headers"
					),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
