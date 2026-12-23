import operation from "../../../_operations/addressing/address-maps/zones/bulk-create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * bulk-create command
 * @generated from apis/overlays/addressing.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 addressing address-maps zones bulk-create\n\nAdd multiple zones as members of a particular address map."
		),
		{
			"address-map-id": {
				type: "string",
				description: "Identifier of an Address Map.",
				demandOption: true,
			},
			zones: { type: "string", array: true, description: "The zones field" },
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
	command: "bulk-create",
	describe: "Add Multiple Zones to an Address Map",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "addressing address-maps zones bulk-create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["zones"] === undefined) {
						throw new Error(
							"--zones is required (or pass --body with this field set)."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf addressing address-maps zones bulk-create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"address-map-id": String(argv["address-map-id"] ?? ""),
							},
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								address_map_id: argv["address-map-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							address_map_id: argv["address-map-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					zones: argv["zones"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf addressing address-maps zones bulk-create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							"address-map-id": String(argv["address-map-id"] ?? ""),
						},
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							address_map_id: argv["address-map-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						address_map_id: argv["address-map-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
