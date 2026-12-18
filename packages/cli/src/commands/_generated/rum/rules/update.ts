import operation from "../../_operations/rum/rules/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/rum.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 rum rules update <rule-id>\n\nUpdates a rule in a Web Analytics ruleset."
		)
		.positional("rule-id", {
			type: "string",
			description: "The Web Analytics rule identifier.",
			demandOption: true,
		})
		.option("ruleset-id", {
			type: "string",
			description: "The Web Analytics ruleset identifier.",
			demandOption: true,
		})
		.option("host", { type: "string", description: "The host field" })
		.option("inclusive", {
			type: "boolean",
			description:
				"Whether the rule includes or excludes traffic from being measured.",
		})
		.option("is-paused", {
			type: "boolean",
			description: "Whether the rule is paused or not.",
		})
		.option("paths", {
			type: "string",
			array: true,
			description: "The paths field",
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
	command: "update <rule-id>",
	describe: "Update a Web Analytics rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "rum rules update",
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
						await client.preview(
							operation,
							{
								body: bodyData,
								account_id: accountId,
								ruleset_id: argv["ruleset-id"],
								rule_id: argv["rule-id"],
							},
							{
								command: "cf rum rules update",
								path: "/accounts/{account_id}/rum/v2/{ruleset_id}/rule/{rule_id}",
								pathParams: { ruleset_id: "ruleset-id", rule_id: "rule-id" },
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							ruleset_id: argv["ruleset-id"],
							rule_id: argv["rule-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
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
					await client.preview(
						operation,
						{
							body: bodyData,
							account_id: accountId,
							ruleset_id: argv["ruleset-id"],
							rule_id: argv["rule-id"],
						},
						{
							command: "cf rum rules update",
							path: "/accounts/{account_id}/rum/v2/{ruleset_id}/rule/{rule_id}",
							pathParams: { ruleset_id: "ruleset-id", rule_id: "rule-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						ruleset_id: argv["ruleset-id"],
						rule_id: argv["rule-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
