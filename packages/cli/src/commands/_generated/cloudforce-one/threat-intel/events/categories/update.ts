import operation from "../../../../_operations/cloudforce-one/threat-intel/events/categories/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one threat-intel events categories update <category-id>\n\nUpdates the given fields of an event category and leaves the other fields unchanged."
		)
		.positional("category-id", {
			type: "string",
			description: "Category UUID.",
			demandOption: true,
		})
		.option("kill-chain", {
			type: "number",
			description: "The killChain field",
		})
		.option("mitre-attack", {
			type: "string",
			array: true,
			description: "The mitreAttack field",
		})
		.option("mitre-capec", {
			type: "string",
			array: true,
			description: "The mitreCapec field",
		})
		.option("name", { type: "string", description: "The name field" })
		.option("shortname", { type: "string", description: "The shortname field" })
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
	command: "update <category-id>",
	describe: "Update an event category",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one threat-intel events categories update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf cloudforce-one threat-intel events categories update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/cloudforce-one/events/event-categories/by-id/${argv["category-id"] == null ? "<category-id>" : encodeURIComponent(String(argv["category-id"]))}`,
						pathParams: { "category-id": String(argv["category-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										killChain: argv["kill-chain"],
										mitreAttack: argv["mitre-attack"],
										mitreCapec: argv["mitre-capec"],
										name: resolveFileToken(
											argv["name"] as string | undefined,
											"name",
											"text"
										),
										shortname: resolveFileToken(
											argv["shortname"] as string | undefined,
											"shortname",
											"text"
										),
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							category_id: argv["category-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					killChain: argv["kill-chain"],
					mitreAttack: argv["mitre-attack"],
					mitreCapec: argv["mitre-capec"],
					name: resolveFileToken(
						argv["name"] as string | undefined,
						"name",
						"text"
					),
					shortname: resolveFileToken(
						argv["shortname"] as string | undefined,
						"shortname",
						"text"
					),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						category_id: argv["category-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
