import operation from "../../../_operations/zero-trust/casb/content/export.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * export command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 zero-trust casb content export\n\nCreates a CSV export for content and accepts optional filters in the payload."
		),
		{
			"dlp-profile-id": {
				type: "string",
				array: true,
				description: "Filter by DLP profile IDs.",
			},
			"dlp-profile-information": {
				type: "string",
				description:
					'DLP profile metadata for the export. Provide as a JSON array of objects. Shape: [{"entries": [{...}], "id": string, "name": string}].',
			},
			"integration-id": {
				type: "string",
				array: true,
				description: "Filter by integration IDs.",
			},
			"max-affliction-date": {
				type: "string",
				description: "Filter to view content flagged on or before this date.",
			},
			"min-affliction-date": {
				type: "string",
				description: "Filter to view content flagged on or after this date.",
			},
			orders: {
				type: "string",
				description:
					'Ordering specifications for the export. Provide as a JSON array of objects. Shape: [({"direction": "asc" | "desc", "name": string} & {"name": "asset_name" | "dlp_profile_count" | "integration_name" | ...more})].',
			},
			search: { type: "string", description: "Search term to filter content." },
			vendors: {
				type: "string",
				array: true,
				description: "Filter by vendor types.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for creating content exports.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "export",
	describe: "Create a content export",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb content export",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["dlp-profile-information"] === undefined) {
						throw new Error(
							"--dlp-profile-information is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust casb content export",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/data-security/posture/content/export`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										dlp_profile_id: argv["dlp-profile-id"],
										dlp_profile_information: parseObjectArray(
											argv["dlp-profile-information"],
											"dlp-profile-information"
										),
										integration_id: argv["integration-id"],
										max_affliction_date: argv["max-affliction-date"],
										min_affliction_date: argv["min-affliction-date"],
										orders: parseObjectArray(argv["orders"], "orders"),
										search: argv["search"],
										vendors: argv["vendors"],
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
					const result = await withProgress(`Loading`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Loaded` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					dlp_profile_id: argv["dlp-profile-id"],
					dlp_profile_information: parseObjectArray(
						argv["dlp-profile-information"],
						"dlp-profile-information"
					),
					integration_id: argv["integration-id"],
					max_affliction_date: argv["max-affliction-date"],
					min_affliction_date: argv["min-affliction-date"],
					orders: parseObjectArray(argv["orders"], "orders"),
					search: argv["search"],
					vendors: argv["vendors"],
				});
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
