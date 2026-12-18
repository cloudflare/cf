import operation from "../../../_operations/zero-trust/cws/policies/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust cws policies create\n\nCreates a policy from inline Rego source, an entrypoint, and a filter expression."
		)
		.option("description", {
			type: "string",
			description: "Optional free-form description.",
		})
		.option("entrypoint", {
			type: "string",
			description:
				"Non-function rule declared in rego_source. Evaluation uses data.<package_path>.<entrypoint>.",
		})
		.option("filter", {
			type: "string",
			description:
				"Filter expression that determines whether this policy applies. Maximum 4096 UTF-8 bytes.",
		})
		.option("name", { type: "string", description: "Name of the policy" })
		.option("rego-source", {
			type: "string",
			description:
				'Inline Rego source with a package beginning with "policy." Maximum 16384 UTF-8 bytes.',
		})
		.option("tags", {
			type: "string",
			description:
				'Tags to attach. Keys are limited to 256 UTF-8 bytes and values to 1024 UTF-8 bytes. Provide as a JSON object. Shape: {"<key>": string}.',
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
	command: "create",
	describe: "Create a new policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust cws policies create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["entrypoint"] === undefined) {
						argv["entrypoint"] = await promptForRequiredField(
							"entrypoint",
							"Non-function rule declared in rego_source. Evaluation uses data.<package_path>.<entrypoint>."
						);
					}
					if (argv["filter"] === undefined) {
						argv["filter"] = await promptForRequiredField(
							"filter",
							"Filter expression that determines whether this policy applies. Maximum 4096 UTF-8 bytes."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Name of the policy"
						);
					}
					if (argv["rego-source"] === undefined) {
						argv["rego-source"] = await promptForRequiredField(
							"rego-source",
							'Inline Rego source with a package beginning with "policy." Maximum 16384 UTF-8 bytes.'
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
						await client.preview(
							operation,
							{ body: bodyData, account_id: accountId },
							{
								command: "cf zero-trust cws policies create",
								path: "/accounts/{account_id}/cws/policies",
								pathParams: {},
							}
						);
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						description: argv["description"],
						entrypoint: argv["entrypoint"],
						filter: argv["filter"],
						name: argv["name"],
						rego_source: argv["rego-source"],
						tags: parseJsonMap(argv["tags"], "tags"),
					},
					[["tags"]]
				);
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, account_id: accountId },
						{
							command: "cf zero-trust cws policies create",
							path: "/accounts/{account_id}/cws/policies",
							pathParams: {},
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
