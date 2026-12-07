import operation from "../../../_operations/zero-trust/gateway/profiles/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust gateway profiles update <profile-id>\n\nReplace a profile's name, description, and expression. Supply both name and expression; omitting description clears it. Names must remain unique within the account, ignoring case. Expression changes apply to all rules referencing the profile. The API rejects changes that make any referencing rule invalid, and rejects changes to the derived section while rules reference the profile."
		)
		.positional("profile-id", {
			type: "string",
			description: "Identify the resource with a UUID.",
			demandOption: true,
		})
		.option("description", {
			type: "string",
			description:
				"A description of the profile. Defaults to an empty string when omitted on create or update.",
		})
		.option("expression", {
			type: "string",
			description:
				"A wirefilter expression of 1 to 4096 UTF-8 bytes. Multibyte characters\nconsume more than one byte; the API enforces this byte limit.\nAll selectors must belong to a single section (traffic, identity, or\ndevice posture), and the expression must be compatible with at least\none Gateway filter.\nProfiles cannot reference other profiles using expand().",
		})
		.option("name", {
			type: "string",
			description:
				"Profile name, unique within the account ignoring case. Must be between\n1 and 200 UTF-8 bytes. Multibyte characters consume more than one byte;\nthe API enforces this byte limit.",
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
	command: "update <profile-id>",
	describe: "Update a Zero Trust Gateway profile",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust gateway profiles update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["expression"] === undefined) {
						argv["expression"] = await promptForRequiredField(
							"expression",
							"A wirefilter expression of 1 to 4096 UTF-8 bytes. Multibyte characters consume more than one byte; the API enforces this byte limit. All selectors must belong to a single section (traffic, identity, or device posture), and the expression must be compatible with at least one Gateway filter. Profiles cannot reference other profiles using expand()."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Profile name, unique within the account ignoring case. Must be between 1 and 200 UTF-8 bytes. Multibyte characters consume more than one byte; the API enforces this byte limit."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust gateway profiles update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/gateway/profiles/${argv["profile-id"] == null ? "<profile-id>" : encodeURIComponent(String(argv["profile-id"]))}`,
						pathParams: { "profile-id": String(argv["profile-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										description: resolveFileToken(
											argv["description"] as string | undefined,
											"description",
											"text"
										),
										expression: resolveFileToken(
											argv["expression"] as string | undefined,
											"expression",
											"text"
										),
										name: resolveFileToken(
											argv["name"] as string | undefined,
											"name",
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
							profile_id: argv["profile-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: resolveFileToken(
						argv["description"] as string | undefined,
						"description",
						"text"
					),
					expression: resolveFileToken(
						argv["expression"] as string | undefined,
						"expression",
						"text"
					),
					name: resolveFileToken(
						argv["name"] as string | undefined,
						"name",
						"text"
					),
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						profile_id: argv["profile-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
