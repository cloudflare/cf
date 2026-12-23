import operation from "../../_operations/rum/rules/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/rum.ts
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
		yargs
			.usage(
				"$0 rum rules create <ruleset-id>\n\nCreates a new rule in a Web Analytics ruleset."
			)
			.positional("ruleset-id", {
				type: "string",
				description: "The Web Analytics ruleset identifier.",
				demandOption: true,
			}),
		{
			host: { type: "string", description: "The host field" },
			inclusive: {
				type: "boolean",
				description:
					"Whether the rule includes or excludes traffic from being measured.",
			},
			"is-paused": {
				type: "boolean",
				description: "Whether the rule is paused or not.",
			},
			paths: { type: "string", array: true, description: "The paths field" },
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
	command: "create <ruleset-id>",
	describe: "Create a Web Analytics rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "rum rules create",
				classification: {
					safeFlags: ["inclusive", "is-paused", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							command: "cf rum rules create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { "ruleset-id": String(argv["ruleset-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								ruleset_id: argv["ruleset-id"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							ruleset_id: argv["ruleset-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					host: argv["host"],
					inclusive: argv["inclusive"],
					is_paused: argv["is-paused"],
					paths: argv["paths"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf rum rules create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "ruleset-id": String(argv["ruleset-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							ruleset_id: argv["ruleset-id"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						ruleset_id: argv["ruleset-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
