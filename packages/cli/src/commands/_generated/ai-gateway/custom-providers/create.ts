import operation from "../../_operations/ai-gateway/custom-providers/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/ai-gateway.ts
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
			"$0 ai-gateway custom-providers create\n\nCreates an account-level custom provider that forwards AI Gateway requests to the HTTPS base URL you supply. Requests reference the provider as `custom-{slug}`, so the slug must be unique within the account."
		),
		{
			"base-url": { type: "string", description: "The base_url field" },
			beta: { type: "boolean", description: "The beta field" },
			"curl-example": { type: "string", description: "The curl_example field" },
			description: { type: "string", description: "The description field" },
			enable: { type: "boolean", description: "The enable field" },
			headers: {
				type: "string",
				description:
					"JSON object of extra HTTP headers that AI Gateway sends to the provider. Values can contain credentials.",
			},
			"js-example": { type: "string", description: "The js_example field" },
			link: { type: "string", description: "The link field" },
			name: { type: "string", description: "The name field" },
			position: { type: "number", description: "The position field" },
			slug: { type: "string", description: "The slug field" },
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
	).coerce("position", finiteNumber("--position"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a custom provider",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway custom-providers create",
				classification: {
					safeFlags: ["beta", "enable", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["base-url"] === undefined) {
						argv["base-url"] = await promptForRequiredField(
							"base-url",
							"The base_url field"
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name field"
						);
					}
					if (argv["slug"] === undefined) {
						argv["slug"] = await promptForRequiredField(
							"slug",
							"The slug field"
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway custom-providers create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/custom-providers`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										base_url: argv["base-url"],
										beta: argv["beta"],
										curl_example: argv["curl-example"],
										description: argv["description"],
										enable: argv["enable"],
										headers: argv["headers"],
										js_example: argv["js-example"],
										link: argv["link"],
										name: argv["name"],
										position: argv["position"],
										slug: argv["slug"],
									}),
						sensitiveBodyPaths: [["headers"]],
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
					base_url: argv["base-url"],
					beta: argv["beta"],
					curl_example: argv["curl-example"],
					description: argv["description"],
					enable: argv["enable"],
					headers: argv["headers"],
					js_example: argv["js-example"],
					link: argv["link"],
					name: argv["name"],
					position: argv["position"],
					slug: argv["slug"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
