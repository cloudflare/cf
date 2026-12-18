import operation from "../../../_operations/api-security/schema-validation/schemas/set-validation.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * set-validation command
 * @generated from apis/overlays/api-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 api-security schema-validation schemas set-validation <schema-id>\n\nEnables or disables validation for an uploaded OpenAPI schema without changing the schema document."
		)
		.positional("schema-id", {
			type: "string",
			description: "The unique identifier of the schema",
			demandOption: true,
		})
		.option("validation-enabled", {
			type: "boolean",
			description: "Flag whether schema is enabled for validation.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "set-validation <schema-id>",
	describe: "Set schema validation state",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "api-security schema-validation schemas set-validation",
				classification: {
					safeFlags: ["validation-enabled", "dry-run"],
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
						await client.preview(
							operation,
							{ body: bodyData, zone_id: zoneId, schema_id: argv["schema-id"] },
							{
								command:
									"cf api-security schema-validation schemas set-validation",
								path: "/zones/{zone_id}/schema_validation/schemas/{schema_id}",
								pathParams: { zone_id: "zone-id", schema_id: "schema-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							schema_id: argv["schema-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					validation_enabled: argv["validation-enabled"],
				});
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, zone_id: zoneId, schema_id: argv["schema-id"] },
						{
							command:
								"cf api-security schema-validation schemas set-validation",
							path: "/zones/{zone_id}/schema_validation/schemas/{schema_id}",
							pathParams: { zone_id: "zone-id", schema_id: "schema-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						schema_id: argv["schema-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
