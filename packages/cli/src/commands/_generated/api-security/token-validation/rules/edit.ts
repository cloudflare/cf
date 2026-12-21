import operation from "../../../_operations/api-security/token-validation/rules/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/api-security.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 api-security token-validation rules edit <rule-id>\n\nUpdates only the supplied fields on a token validation rule."
			)
			.positional("rule-id", {
				type: "string",
				description: "Token Validation Rule ID",
				demandOption: true,
			}),
		{
			action: {
				type: "string",
				description:
					"Action to take on requests that match operations included in `selector` and fail `expression`.",
				choices: ["log", "block"],
			},
			description: {
				type: "string",
				description:
					"A human-readable description that gives more details than `title`.",
			},
			enabled: { type: "boolean", description: "Toggle rule on or off." },
			expression: {
				type: "string",
				description:
					"Rule expression. Requests that fail to match this expression will be subject to `action`.\n\nFor details on expressions, see the [Cloudflare Docs](https://developers.cloudflare.com/api-shield/security/jwt-validation/).\n",
			},
			"selector-exclude": {
				type: "string",
				description:
					'Ignore operations that were otherwise included by `include`. Provide as a JSON array of objects or null. Shape: [{"operation_ids"?: [string]}]. ? marks optional keys.',
			},
			"selector-include": {
				type: "string",
				description:
					'Select all matching operations. Provide as a JSON array of objects or null. Shape: [{"host"?: [string]}]. ? marks optional keys.',
			},
			title: {
				type: "string",
				description: "A human-readable name for the rule.",
			},
			"position-index": {
				type: "number",
				description: "Move rule to this position",
			},
			"position-before": {
				type: "string",
				description: "Move rule to before rule with this ID.",
			},
			"position-after": {
				type: "string",
				description: "Move rule to after rule with this ID.",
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
		.coerce("position-index", finiteNumber("--position-index"))
		.conflicts("position-index", ["position-before", "position-after"])
		.conflicts("position-before", ["position-index", "position-after"])
		.conflicts("position-after", ["position-index", "position-before"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <rule-id>",
	describe: "Edit a token validation rule",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "api-security token-validation rules edit",
				classification: {
					safeFlags: ["action", "enabled", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf api-security token-validation rules edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/token_validation/rules/${argv["rule-id"] == null ? "<rule-id>" : encodeURIComponent(String(argv["rule-id"]))}`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
							"rule-id": String(argv["rule-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										action: argv["action"],
										description: argv["description"],
										enabled: argv["enabled"],
										expression: argv["expression"],
										selector: {
											exclude: parseObjectArray(
												argv["selector-exclude"],
												"selector-exclude",
												true
											),
											include: parseObjectArray(
												argv["selector-include"],
												"selector-include",
												true
											),
										},
										title: argv["title"],
										position: {
											index: argv["position-index"],
											before: argv["position-before"],
											after: argv["position-after"],
										},
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							zone_id: zoneId,
							rule_id: argv["rule-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					action: argv["action"],
					description: argv["description"],
					enabled: argv["enabled"],
					expression: argv["expression"],
					selector: {
						exclude: parseObjectArray(
							argv["selector-exclude"],
							"selector-exclude",
							true
						),
						include: parseObjectArray(
							argv["selector-include"],
							"selector-include",
							true
						),
					},
					title: argv["title"],
					position: {
						index: argv["position-index"],
						before: argv["position-before"],
						after: argv["position-after"],
					},
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						zone_id: zoneId,
						rule_id: argv["rule-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
