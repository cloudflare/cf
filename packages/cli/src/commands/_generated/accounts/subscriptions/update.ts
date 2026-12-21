import operation from "../../_operations/accounts/subscriptions/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/accounts.ts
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
		yargs
			.usage(
				"$0 accounts subscriptions update <subscription-identifier>\n\nUpdates an account subscription."
			)
			.positional("subscription-identifier", {
				type: "string",
				description: "Subscription identifier tag.",
				demandOption: true,
			}),
		{
			"app-install-id": {
				type: "string",
				description: "app install id.",
				deprecated: true,
			},
			"component-values": {
				type: "string",
				description:
					'Configurable component values for the subscription. Provide as a JSON array of objects. Shape: [{"default"?: number, "display_name"?: string, "kind"?: "enum" | "sum" | "usage", "name"?: string, "price"?: number, ...more}]. ? marks optional keys.',
			},
			frequency: {
				type: "string",
				description: "How often the subscription is renewed automatically.",
				choices: ["weekly", "monthly", "quarterly", "yearly"],
			},
			"rate-plan-currency": {
				type: "string",
				description: "The currency applied to the rate plan subscription.",
			},
			"rate-plan-externally-managed": {
				type: "boolean",
				description:
					"Whether this rate plan is managed externally from Cloudflare.",
			},
			"rate-plan-id": {
				type: "string",
				description: "The ID of the rate plan.",
			},
			"rate-plan-is-contract": {
				type: "boolean",
				description:
					"Whether a rate plan is enterprise-based (or newly adopted term contract).",
			},
			"rate-plan-public-name": {
				type: "string",
				description: "The full name of the rate plan.",
			},
			"rate-plan-scope": {
				type: "string",
				description: "The scope that this rate plan applies to.",
			},
			"rate-plan-sets": {
				type: "string",
				array: true,
				description:
					"The list of sets this rate plan applies to. Returns array of strings.",
			},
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
	command: "update <subscription-identifier>",
	describe: "Update Subscription",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "accounts subscriptions update",
				classification: {
					safeFlags: [
						"frequency",
						"rate-plan-externally-managed",
						"rate-plan-is-contract",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf accounts subscriptions update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/subscriptions/${argv["subscription-identifier"] == null ? "<subscription-identifier>" : encodeURIComponent(String(argv["subscription-identifier"]))}`,
						pathParams: {
							"subscription-identifier": String(
								argv["subscription-identifier"] ?? ""
							),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										app: {
											install_id: argv["app-install-id"],
										},
										component_values: parseObjectArray(
											argv["component-values"],
											"component-values"
										),
										frequency: argv["frequency"],
										rate_plan: {
											currency: argv["rate-plan-currency"],
											externally_managed: argv["rate-plan-externally-managed"],
											id: argv["rate-plan-id"],
											is_contract: argv["rate-plan-is-contract"],
											public_name: argv["rate-plan-public-name"],
											scope: argv["rate-plan-scope"],
											sets: argv["rate-plan-sets"],
										},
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
							subscription_identifier: argv["subscription-identifier"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					app: {
						install_id: argv["app-install-id"],
					},
					component_values: parseObjectArray(
						argv["component-values"],
						"component-values"
					),
					frequency: argv["frequency"],
					rate_plan: {
						currency: argv["rate-plan-currency"],
						externally_managed: argv["rate-plan-externally-managed"],
						id: argv["rate-plan-id"],
						is_contract: argv["rate-plan-is-contract"],
						public_name: argv["rate-plan-public-name"],
						scope: argv["rate-plan-scope"],
						sets: argv["rate-plan-sets"],
					},
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						subscription_identifier: argv["subscription-identifier"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
