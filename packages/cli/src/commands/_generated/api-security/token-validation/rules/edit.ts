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
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 api-security token-validation rules edit <rule-id>\n\nUpdates only the supplied fields on a token validation rule."
		)
		.positional("rule-id", {
			type: "string",
			description: "Token Validation Rule ID",
			demandOption: true,
		})
		.option("action", {
			type: "string",
			description:
				"Action to take on requests that match operations included in `selector` and fail `expression`.",
			choices: ["log", "block"],
		})
		.option("description", {
			type: "string",
			description:
				"A human-readable description that gives more details than `title`.",
		})
		.option("enabled", {
			type: "boolean",
			description: "Toggle rule on or off.",
		})
		.option("expression", {
			type: "string",
			description:
				"Rule expression. Requests that fail to match this expression will be subject to `action`.\n\nFor details on expressions, see the [Cloudflare Docs](https://developers.cloudflare.com/api-shield/security/jwt-validation/).\n",
		})
		.option("selector-exclude", {
			type: "string",
			description:
				'Ignore operations that were otherwise included by `include`. Provide as a JSON array of objects or null. Shape: [{"operation_ids"?: [string]}]. ? marks optional keys.',
		})
		.option("selector-include", {
			type: "string",
			description:
				'Select all matching operations. Provide as a JSON array of objects or null. Shape: [{"host"?: [string]}]. ? marks optional keys.',
		})
		.option("title", {
			type: "string",
			description: "A human-readable name for the rule.",
		})
		.option("position-index", {
			type: "number",
			description: "Move rule to this position",
		})
		.coerce("position-index", finiteNumber("--position-index"))
		.option("position-before", {
			type: "string",
			description: "Move rule to before rule with this ID.",
		})
		.option("position-after", {
			type: "string",
			description: "Move rule to after rule with this ID.",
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
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
					dryRun: argv.dryRun,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await client.preview(
							operation,
							{ body: bodyData, zone_id: zoneId, rule_id: argv["rule-id"] },
							{
								command: "cf api-security token-validation rules edit",
								path: "/zones/{zone_id}/token_validation/rules/{rule_id}",
								pathParams: { zone_id: "zone-id", rule_id: "rule-id" },
							}
						);
						return;
					}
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
				if (argv.dryRun) {
					await client.preview(
						operation,
						{ body: bodyData, zone_id: zoneId, rule_id: argv["rule-id"] },
						{
							command: "cf api-security token-validation rules edit",
							path: "/zones/{zone_id}/token_validation/rules/{rule_id}",
							pathParams: { zone_id: "zone-id", rule_id: "rule-id" },
						}
					);
					return;
				}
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
