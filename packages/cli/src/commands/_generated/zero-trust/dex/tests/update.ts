import operation from "../../../_operations/zero-trust/dex/tests/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 zero-trust dex tests update <dex-test-id>\n\nUpdate a DEX test."
			)
			.positional("dex-test-id", {
				type: "string",
				description: "Unique identifier for a DEX test.",
				demandOption: true,
			}),
		{
			"data-host": {
				type: "string",
				description: "The desired endpoint to test.",
			},
			"data-kind": {
				type: "string",
				description: "The type of test.",
				choices: ["http", "traceroute"],
			},
			"data-method": {
				type: "string",
				description: "The HTTP request method type.",
				choices: ["GET"],
			},
			description: {
				type: "string",
				description: "Additional details about the test.",
			},
			enabled: {
				type: "boolean",
				description: "Determines whether or not the test is active.",
			},
			interval: { type: "string", description: "How often the test will run." },
			name: {
				type: "string",
				description: "The name of the DEX test. Must be unique.",
			},
			"target-policies": {
				type: "string",
				description:
					'DEX rules targeted by this test. Provide as a JSON array of objects. Shape: [{"id": string, "default"?: boolean, "name"?: string}]. ? marks optional keys.',
			},
			targeted: { type: "boolean", description: "The targeted field" },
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
	command: "update <dex-test-id>",
	describe: "Update Device DEX test",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust dex tests update",
				classification: {
					safeFlags: [
						"data-kind",
						"data-method",
						"enabled",
						"targeted",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["data-host"] === undefined) {
						argv["data-host"] = await promptForRequiredField(
							"data-host",
							"The desired endpoint to test."
						);
					}
					if (argv["data-kind"] === undefined) {
						argv["data-kind"] = await promptForRequiredEnumField(
							"data-kind",
							"The type of test.",
							["http", "traceroute"] as const
						);
					}
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["interval"] === undefined) {
						argv["interval"] = await promptForRequiredField(
							"interval",
							"How often the test will run."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name of the DEX test. Must be unique."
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
							command: "cf zero-trust dex tests update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: { "dex-test-id": String(argv["dex-test-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								dex_test_id: argv["dex-test-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							dex_test_id: argv["dex-test-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					data: {
						host: argv["data-host"],
						kind: argv["data-kind"],
						method: argv["data-method"],
					},
					description: argv["description"],
					enabled: argv["enabled"],
					interval: argv["interval"],
					name: argv["name"],
					target_policies: parseObjectArray(
						argv["target-policies"],
						"target-policies"
					),
					targeted: argv["targeted"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf zero-trust dex tests update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: { "dex-test-id": String(argv["dex-test-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							dex_test_id: argv["dex-test-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						dex_test_id: argv["dex-test-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
