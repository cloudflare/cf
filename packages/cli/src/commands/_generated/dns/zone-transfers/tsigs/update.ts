import operation from "../../../_operations/dns/zone-transfers/tsigs/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/dns.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage("$0 dns zone-transfers tsigs update <tsig-id>\n\nModify TSIG.")
			.positional("tsig-id", {
				type: "string",
				description: "Tsig ID",
				demandOption: true,
			}),
		{
			algo: { type: "string", description: "TSIG algorithm." },
			name: { type: "string", description: "TSIG key name." },
			secret: { type: "string", description: "TSIG secret." },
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
	command: "update <tsig-id>",
	describe: "Update TSIG",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "dns zone-transfers tsigs update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["algo"] === undefined) {
						argv["algo"] = await promptForRequiredField(
							"algo",
							"TSIG algorithm."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"TSIG key name."
						);
					}
					if (argv["secret"] === undefined) {
						argv["secret"] = await promptForRequiredField(
							"secret",
							"TSIG secret.",
							{ kind: "secret" }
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
							command: "cf dns zone-transfers tsigs update",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: { "tsig-id": String(argv["tsig-id"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								tsig_id: argv["tsig-id"],
							}),
							sensitiveBodyPaths: [["secret"]],
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							tsig_id: argv["tsig-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					algo: argv["algo"],
					name: argv["name"],
					secret: argv["secret"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf dns zone-transfers tsigs update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: { "tsig-id": String(argv["tsig-id"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							tsig_id: argv["tsig-id"],
						}),
						sensitiveBodyPaths: [["secret"]],
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						tsig_id: argv["tsig-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
