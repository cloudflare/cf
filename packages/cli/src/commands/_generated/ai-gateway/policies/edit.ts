import operation from "../../_operations/ai-gateway/policies/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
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
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 ai-gateway policies edit <id>\n\nChanges the fields you send. Each one replaces the stored field whole, and fields you leave out keep their values. The change applies to requests within 15 minutes. It also discards the policy's draft, if any."
			)
			.positional("id", {
				type: "string",
				description: "The policy ID.",
				demandOption: true,
			}),
		{
			"gateway-id": {
				type: "string",
				description: "The gateway ID.",
				demandOption: true,
			},
			"action-type": {
				type: "string",
				description:
					"Variant descriptions:\n- `no-limit`: Allow matching requests with no limit.\n- `block`: Block matching requests.\n- `limit`: Limit spend over a time window or a calendar period.",
				choices: ["no-limit", "block", "limit"],
			},
			"action-except": {
				type: "boolean",
				description:
					"When true, block requests that do not match `resource` instead.",
			},
			"action-alerts": {
				type: "string",
				description:
					'Up to 5 alerts. Only for `named-interval`. Provide as a JSON array of objects. Shape: [{"percentage": number}].',
			},
			"action-amount": {
				type: "number",
				description: "The spend limit in USD.",
			},
			"action-period": {
				type: "string",
				description:
					"A UTC calendar period. Required for `named-interval`, and only for it.",
				choices: ["monthly", "weekly", "daily", "hourly"],
			},
			"action-technique": {
				type: "string",
				description:
					"How the limit resets: `sliding` covers the last `window` seconds, `fixed` resets every `window` seconds, and `named-interval` resets at the start of each `period`.",
				choices: ["fixed", "sliding", "named-interval"],
			},
			"action-window": {
				type: "number",
				description:
					"The window length in seconds. Required for `fixed` and `sliding`, and only for them.",
			},
			actor: {
				type: "string",
				description:
					"Who the policy applies to: a template whose `{…}` parts are CEL, such as `{cf.user.email}`. Each value gets its own spend limit.",
			},
			condition: {
				type: "string",
				description:
					"A CEL expression over `cf` and `metadata`; the policy applies when it is true.",
			},
			enabled: {
				type: "boolean",
				description: "Whether the policy applies to requests.",
			},
			name: { type: "string", description: "A label for the policy." },
			"resource-models": {
				type: "string",
				array: true,
				description: "The models to match. Omit to match every model.",
			},
			"resource-providers": {
				type: "string",
				array: true,
				description:
					"The providers to match. Omit to match every provider. With `models`, list exactly one.",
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
		.coerce("action-amount", finiteNumber("--action-amount"))
		.coerce("action-window", finiteNumber("--action-window"))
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
		.implies("action-window", ["action-amount", "action-technique"])
		.check((argv) => {
			const groupSet = [
				"action-type",
				"action-except",
				"action-alerts",
				"action-amount",
				"action-period",
				"action-technique",
				"action-window",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["action-type"].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --action-* flag is set`
					);
				}
			}
			return true;
		});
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
	command: "edit <id>",
	describe: "Edit a policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-gateway policies edit",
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
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-gateway policies edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-gateway/gateways/${argv["gateway-id"] == null ? "<gateway-id>" : encodeURIComponent(String(argv["gateway-id"]))}/policies/${argv["id"] == null ? "<id>" : encodeURIComponent(String(argv["id"]))}`,
						pathParams: {
							"gateway-id": String(argv["gateway-id"] ?? ""),
							id: String(argv["id"] ?? ""),
						},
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
											actor: argv["actor"],
											condition: argv["condition"],
											enabled: argv["enabled"],
											name: argv["name"],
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
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							gateway_id: argv["gateway-id"],
							id: argv["id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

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
					actor: argv["actor"],
					condition: argv["condition"],
					enabled: argv["enabled"],
					name: argv["name"],
					resource: {
						models: argv["resource-models"],
						providers: argv["resource-providers"],
					},
				});
				validateBodyUnions(bodyData, bodyUnions);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						gateway_id: argv["gateway-id"],
						id: argv["id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
