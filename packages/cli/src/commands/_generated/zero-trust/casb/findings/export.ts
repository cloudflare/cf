import operation from "../../../_operations/zero-trust/casb/findings/export.js";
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
			"$0 zero-trust casb findings export\n\nCreates a CSV export for findings and accepts optional filters in the payload."
		),
		{
			ignored: {
				type: "boolean",
				description:
					"Filter for only the ignored findings. Set to false to only see active items.",
			},
			"integration-id": {
				type: "string",
				array: true,
				description: "Filter by multiple integration IDs.",
			},
			"max-affliction-date": {
				type: "string",
				description:
					"Filter to view findings that occurred on or before the affliction date. Can be a date-time in ISO 8601 format or an epoch timestamp.",
			},
			"min-affliction-date": {
				type: "string",
				description:
					"Filter to view findings that occurred on or after the affliction date. Can be a date-time in ISO 8601 format or an epoch timestamp.",
			},
			orders: {
				type: "string",
				description:
					'Which fields to use when ordering the findings. Provide as a JSON array of objects. Shape: [{"direction": "asc" | "desc", "name": "instance_count" | "finding.name" | "integration.name" | ...more}].',
			},
			product: {
				type: "string",
				description: "Filter by finding's category product.",
				choices: ["SaaS", "Cloud"],
			},
			search: { type: "string", description: "A search term." },
			severities: {
				type: "string",
				array: true,
				description: "Filter by severity levels.",
			},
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
					"Raw JSON request body (bypasses individual flags). Filter specification for findings export jobs.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "export",
	describe: "Create new findings export request",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust casb findings export",
				classification: {
					safeFlags: ["ignored", "product", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust casb findings export",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/data-security/posture/findings/export`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										ignored: argv["ignored"],
										integration_id: argv["integration-id"],
										max_affliction_date: argv["max-affliction-date"],
										min_affliction_date: argv["min-affliction-date"],
										orders: parseObjectArray(argv["orders"], "orders"),
										product: argv["product"],
										search: argv["search"],
										severities: argv["severities"],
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

				// Assemble request body from individual flags
				const bodyData = compactBody({
					ignored: argv["ignored"],
					integration_id: argv["integration-id"],
					max_affliction_date: argv["max-affliction-date"],
					min_affliction_date: argv["min-affliction-date"],
					orders: parseObjectArray(argv["orders"], "orders"),
					product: argv["product"],
					search: argv["search"],
					severities: argv["severities"],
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
