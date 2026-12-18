import operation from "../../_operations/zaraz/publish/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/zaraz.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getZoneId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import { parseBody } from "#lib/body-parser.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zaraz publish create\n\nPublish current Zaraz preview configuration for a zone."
		)
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Zaraz configuration description.",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Publish Zaraz preview configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zaraz publish create",
				classification: {
					safeFlags: ["dry-run"],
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
							{ body: bodyData, zone_id: zoneId },
							{
								command: "cf zaraz publish create",
								path: "/zones/{zone_id}/settings/zaraz/publish",
								pathParams: { zone_id: "zone-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.dryRun) {
					await previewApiRequest(
						client,
						"POST",
						`/zones/${argv.zoneId}/settings/zaraz/publish`,
						{},
						{
							command: "cf zaraz publish create",
							path: "/zones/{zone_id}/settings/zaraz/publish",
							pathParams: { zone_id: "zone-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/zones/${argv.zoneId}/settings/zaraz/publish`
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
