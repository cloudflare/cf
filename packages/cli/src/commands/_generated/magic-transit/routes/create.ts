import operation from "../../_operations/magic-transit/routes/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/magic-transit.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 magic-transit routes create\n\nCreates a new Magic static route. Use `?validate_only=true` as an optional query parameter to run validation only without persisting changes."
		),
		{
			description: {
				type: "string",
				description:
					"An optional human provided description of the static route.",
			},
			nexthop: {
				type: "string",
				description: "The next-hop IP Address for the static route.",
			},
			prefix: {
				type: "string",
				description: "IP Prefix in Classless Inter-Domain Routing format.",
			},
			priority: {
				type: "number",
				description: "Priority of the static route.",
			},
			"scope-colo-names": {
				type: "string",
				array: true,
				description: "List of colo names for the ECMP scope.",
			},
			"scope-colo-regions": {
				type: "string",
				array: true,
				description: "List of colo regions for the ECMP scope.",
			},
			weight: {
				type: "number",
				description: "Optional weight of the ECMP scope - if provided.",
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
	)
		.coerce("priority", finiteNumber("--priority"))
		.coerce("weight", finiteNumber("--weight"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a Route",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "magic-transit routes create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["nexthop"] === undefined) {
						argv["nexthop"] = await promptForRequiredField(
							"nexthop",
							"The next-hop IP Address for the static route."
						);
					}
					if (argv["prefix"] === undefined) {
						argv["prefix"] = await promptForRequiredField(
							"prefix",
							"IP Prefix in Classless Inter-Domain Routing format."
						);
					}
					if (argv["priority"] === undefined) {
						throw new Error(
							"--priority is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf magic-transit routes create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/magic/routes`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										description: argv["description"],
										nexthop: argv["nexthop"],
										prefix: argv["prefix"],
										priority: argv["priority"],
										scope: {
											colo_names: argv["scope-colo-names"],
											colo_regions: argv["scope-colo-regions"],
										},
										weight: argv["weight"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					description: argv["description"],
					nexthop: argv["nexthop"],
					prefix: argv["prefix"],
					priority: argv["priority"],
					scope: {
						colo_names: argv["scope-colo-names"],
						colo_regions: argv["scope-colo-regions"],
					},
					weight: argv["weight"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
