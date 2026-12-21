import operation from "../../../_operations/flagship/apps/flags/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/flagship.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 flagship apps flags update <flag-key>\n\nReplaces the entire flag definition. Omitted fields are cleared, not preserved — read before writing. The path key identifies the flag and cannot be renamed by changing the body `key`. A changelog entry is appended when the flag content actually changes; identical updates are no-ops."
			)
			.positional("flag-key", {
				type: "string",
				description: "Case-sensitive key identifying the flag within the app.",
				demandOption: true,
			}),
		{
			"app-id": {
				type: "string",
				description: "Flagship app ID returned when the app was created.",
				demandOption: true,
			},
			"default-variation": {
				type: "string",
				description:
					"Variation the API serves when the flag is off, or when it's on but no rule matches the context. Must be a key in `variations`.",
			},
			description: {
				type: "string",
				description:
					"Optional operator-facing description. It does not affect flag evaluation.",
			},
			enabled: {
				type: "boolean",
				description:
					"When false, the flag bypasses all rules and always serves `default_variation`.",
			},
			key: {
				type: "string",
				description:
					"Unique identifier for the flag within an app. Used in all evaluation and SDK calls.",
			},
			metadata: {
				type: "string",
				description:
					'Key-value metadata associated with the flag. `null` or an empty object clears existing metadata; omission semantics depend on the endpoint (PUT clears it, PATCH preserves it). Provide as a JSON object. Shape: {"<key>": (boolean | string | number)}.',
			},
			public: {
				type: "boolean",
				description:
					"When true, anyone who knows the account, app, and flag key can evaluate this flag without credentials, including from a browser, on the `/public/evaluate` and `/public/ofrep` routes. The regular `/evaluate` routes still require auth. Only the evaluation result and flag metadata are exposed; rules stay private. Defaults to false; omission semantics depend on the endpoint (PUT makes the flag private, PATCH preserves it).",
			},
			rules: {
				type: "string",
				description:
					'Targeting rules evaluated in ascending `priority`; the first matching rule wins. An empty array means the flag always serves `default_variation`. Provide as a JSON array of objects. Shape: [{"conditions": [{...}], "priority": number, "serve_variation": string, "rollout"?: {...}}]. ? marks optional keys.',
			},
			type: {
				type: "string",
				description:
					"Deprecated compatibility field. Omit it; the API ignores this value and infers the type from the flag's variations.",
				deprecated: true,
				choices: ["boolean", "string", "number", "json"],
			},
			variations: {
				type: "string",
				description:
					'Map of variation name to value. All values share the same type (boolean, string, number, or JSON object/array), and each serialized value stays within 10KB. Provide as a JSON object. Shape: {"<key>": (string | number | boolean | ...more)}.',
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
	command: "update <flag-key>",
	describe: "Update flag",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "flagship apps flags update",
				classification: {
					safeFlags: ["enabled", "public", "type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["default-variation"] === undefined) {
						argv["default-variation"] = await promptForRequiredField(
							"default-variation",
							"Variation the API serves when the flag is off, or when it's on but no rule matches the context. Must be a key in \`variations\`."
						);
					}
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
					if (argv["key"] === undefined) {
						argv["key"] = await promptForRequiredField(
							"key",
							"Unique identifier for the flag within an app. Used in all evaluation and SDK calls."
						);
					}
					if (argv["rules"] === undefined) {
						throw new Error(
							"--rules is required (or pass --body with this field set)."
						);
					}
					if (argv["variations"] === undefined) {
						throw new Error(
							"--variations is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf flagship apps flags update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/flagship/apps/${argv["app-id"] == null ? "<app-id>" : encodeURIComponent(String(argv["app-id"]))}/flags/${argv["flag-key"] == null ? "<flag-key>" : encodeURIComponent(String(argv["flag-key"]))}`,
						pathParams: {
							"app-id": String(argv["app-id"] ?? ""),
							"flag-key": String(argv["flag-key"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body, [
										{ path: ["variations"], flag: "variations" },
									])
								: compactBody(
										{
											default_variation: argv["default-variation"],
											description: argv["description"],
											enabled: argv["enabled"],
											key: argv["key"],
											metadata: parseJsonMap(argv["metadata"], "metadata"),
											public: argv["public"],
											rules: parseObjectArray(argv["rules"], "rules"),
											type: argv["type"],
											variations: parseJsonMap(
												argv["variations"],
												"variations",
												true
											),
										},
										[["metadata"], ["variations"]]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? parseBody(argv.body, [
								{ path: ["variations"], flag: "variations" },
							])
						: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							app_id: argv["app-id"],
							flag_key: argv["flag-key"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						default_variation: argv["default-variation"],
						description: argv["description"],
						enabled: argv["enabled"],
						key: argv["key"],
						metadata: parseJsonMap(argv["metadata"], "metadata"),
						public: argv["public"],
						rules: parseObjectArray(argv["rules"], "rules"),
						type: argv["type"],
						variations: parseJsonMap(argv["variations"], "variations", true),
					},
					[["metadata"], ["variations"]]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						app_id: argv["app-id"],
						flag_key: argv["flag-key"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
