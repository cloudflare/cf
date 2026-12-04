import operation from "../../_operations/ai-gateway/policies/create.js";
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
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { validateBodyUnions } from "#lib/body-unions.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-gateway policies create <gateway-id>\n\nCreates a policy on a gateway. It applies to requests as soon as it's created. A gateway can have up to 100 policies."
		)
		.positional("gateway-id", {
			type: "string",
			description: "The gateway ID.",
			demandOption: true,
		})
		.option("action-type", {
			type: "string",
			description:
				"Variant descriptions:\n- `no-limit`: Allow matching requests with no limit.\n- `block`: Block matching requests.\n- `limit`: Limit spend over a time window or a calendar period.",
			choices: ["no-limit", "block", "limit"],
		})
		.coerce("action-type", (value) =>
			resolveFileToken(value, "action-type", "text")
		)
		.option("action-except", {
			type: "boolean",
			description:
				"When true, block requests that do not match `resource` instead.",
		})
		.option("action-alerts", {
			type: "string",
			description:
				'Up to 5 alerts. Only for `named-interval`. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"percentage": number}].',
		})
		.option("action-amount", {
			type: "number",
			description: "The spend limit in USD.",
		})
		.option("action-period", {
			type: "string",
			description:
				"A UTC calendar period. Required for `named-interval`, and only for it.",
			choices: ["monthly", "weekly", "daily", "hourly"],
		})
		.coerce("action-period", (value) =>
			resolveFileToken(value, "action-period", "text")
		)
		.option("action-technique", {
			type: "string",
			description:
				"How the limit resets: `sliding` covers the last `window` seconds, `fixed` resets every `window` seconds, and `named-interval` resets at the start of each `period`.",
			choices: ["fixed", "sliding", "named-interval"],
		})
		.coerce("action-technique", (value) =>
			resolveFileToken(value, "action-technique", "text")
		)
		.option("action-window", {
			type: "number",
			description:
				"The window length in seconds. Required for `fixed` and `sliding`, and only for them.",
		})
		.option("actor", {
			type: "string",
			description:
				"Who the policy applies to: a template whose `{…}` parts are CEL, such as `{cf.user.email}`. Each value gets its own spend limit.",
		})
		.option("condition", {
			type: "string",
			description:
				"A CEL expression over `cf` and `metadata`; the policy applies when it is true.",
		})
		.option("enabled", {
			type: "boolean",
			description: "Whether the policy applies to requests. Defaults to true.",
			default: true,
		})
		.option("name", { type: "string", description: "A label for the policy." })
		.option("resource-models", {
			type: "string",
			array: true,
			description: "The models to match. Omit to match every model.",
		})
		.option("resource-providers", {
			type: "string",
			array: true,
			description:
				"The providers to match. Omit to match every provider. With `models`, list exactly one.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.conflicts("action-except", [
			"action-alerts",
			"action-amount",
			"action-period",
			"action-technique",
			"action-window",
		])
		.conflicts("action-alerts", ["action-except"])
		.implies("action-alerts", ["action-amount", "action-technique"])
		.conflicts("action-amount", ["action-except"])
		.implies("action-amount", ["action-technique"])
		.conflicts("action-period", ["action-except"])
		.implies("action-period", ["action-amount", "action-technique"])
		.conflicts("action-technique", ["action-except"])
		.implies("action-technique", ["action-amount"])
		.conflicts("action-window", ["action-except"])
		.implies("action-window", ["action-amount", "action-technique"]);
}

type Args = InferArgs<typeof builder>;
const bodyUnions: Parameters<typeof validateBodyUnions>[1] = [
	{
		path: ["action"],
		selector: "type",
		variants: [
			{
				values: ["no-limit"],
				schema: {
					type: "object",
					properties: { type: { enum: ["no-limit"] } },
					required: ["type"],
					additionalProperties: false,
				},
			},
			{
				values: ["block"],
				schema: {
					type: "object",
					properties: {
						except: { type: "boolean" },
						type: { enum: ["block"] },
					},
					required: ["type"],
					additionalProperties: false,
				},
			},
			{
				values: ["limit"],
				schema: {
					type: "object",
					properties: {
						alerts: {
							type: "array",
							items: {
								type: "object",
								properties: { percentage: { type: "number" } },
								required: ["percentage"],
								additionalProperties: false,
							},
							maxItems: 5,
						},
						amount: { type: "number" },
						period: { enum: ["monthly", "weekly", "daily", "hourly"] },
						technique: { enum: ["fixed", "sliding", "named-interval"] },
						type: { enum: ["limit"] },
						window: { type: "number" },
					},
					required: ["amount", "technique", "type"],
					additionalProperties: false,
				},
			},
		],
	},
];

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <gateway-id>",
	describe: "Create a policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway policies create",
				classification: {
					safeFlags: [
						"action-type",
						"action-except",
						"action-period",
						"action-technique",
						"enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["action-type"] === undefined) {
						argv["action-type"] = await promptForRequiredEnumField(
							"action-type",
							"Variant descriptions: - \`no-limit\`: Allow matching requests with no limit. - \`block\`: Block matching requests. - \`limit\`: Limit spend over a time window or a calendar period.",
							["no-limit", "block", "limit"] as const
						);
					}
					if (argv["actor"] === undefined) {
						argv["actor"] = await promptForRequiredField(
							"actor",
							"Who the policy applies to: a template whose \`{…}\` parts are CEL, such as \`{cf.user.email}\`. Each value gets its own spend limit."
						);
					}
					if (argv["condition"] === undefined) {
						argv["condition"] = await promptForRequiredField(
							"condition",
							"A CEL expression over \`cf\` and \`metadata\`; the policy applies when it is true."
						);
					}
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"A label for the policy."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway policies create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/gateways/${argv["gateway-id"] == null ? "<gateway-id>" : encodeURIComponent(String(argv["gateway-id"]))}/policies`,
						pathParams: { "gateway-id": String(argv["gateway-id"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: validateBodyUnions(
										compactBody({
											action: {
												type: argv["action-type"],
												except: argv["action-except"],
												alerts: parseObjectArray(
													argv["action-alerts"],
													"action-alerts"
												),
												amount: argv["action-amount"],
												period: argv["action-period"],
												technique: argv["action-technique"],
												window: argv["action-window"],
											},
											actor: resolveFileToken(
												argv["actor"] as string | undefined,
												"actor",
												"text"
											),
											condition: resolveFileToken(
												argv["condition"] as string | undefined,
												"condition",
												"text"
											),
											enabled: argv["enabled"],
											name: resolveFileToken(
												argv["name"] as string | undefined,
												"name",
												"text"
											),
											resource: {
												models: argv["resource-models"],
												providers: argv["resource-providers"],
											},
										}),
										bodyUnions
									),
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
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					action: {
						type: argv["action-type"],
						except: argv["action-except"],
						alerts: parseObjectArray(argv["action-alerts"], "action-alerts"),
						amount: argv["action-amount"],
						period: argv["action-period"],
						technique: argv["action-technique"],
						window: argv["action-window"],
					},
					actor: resolveFileToken(
						argv["actor"] as string | undefined,
						"actor",
						"text"
					),
					condition: resolveFileToken(
						argv["condition"] as string | undefined,
						"condition",
						"text"
					),
					enabled: argv["enabled"],
					name: resolveFileToken(
						argv["name"] as string | undefined,
						"name",
						"text"
					),
					resource: {
						models: argv["resource-models"],
						providers: argv["resource-providers"],
					},
				});
				validateBodyUnions(bodyData, bodyUnions);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
