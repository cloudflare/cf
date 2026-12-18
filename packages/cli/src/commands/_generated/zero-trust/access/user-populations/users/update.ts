import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	previewApiRequest,
	requestApi,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseObjectArray,
	setNestedValue,
} from "#lib/body-parser.js";
import { readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust access user-populations users update <user-id>\n\nUpdates a SCIM user in a user population."
		)
		.positional("user-id", {
			type: "string",
			description: "The SCIM user identifier.",
			demandOption: true,
		})
		.option("user-population-id", {
			type: "string",
			description: "UUID.",
			demandOption: true,
		})
		.option("operations", {
			type: "string",
			description:
				'The Operations field. Provide as a JSON array of objects. Shape: [{"op": "add" | "remove" | "replace", "path"?: string, "value"?: (string | number | boolean | ...more)}]. ? marks optional keys.',
		})
		.option("schemas", {
			type: "string",
			array: true,
			description: "The schemas field",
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
		.option("file", {
			type: "string",
			description: "Path to a file to upload as the request body",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <user-id>",
	describe: "Update a user population user",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access user-populations users update",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["operations"] === undefined) {
						throw new Error(
							"--operations is required (or pass --body with this field set)."
						);
					}
				};
				const parsedBody =
					argv.file !== undefined
						? undefined
						: argv.body !== undefined
							? parseBody(argv.body)
							: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"PATCH",
							`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/scim+json" },
							},
							{
								command: "cf zero-trust access user-populations users update",
								path: "/accounts/{account_id}/access/user_populations/{user_population_id}/users/{user_id}",
								pathParams: {
									user_population_id: "user-population-id",
									user_id: "user-id",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
							{
								body: fileContent,
								headers: { "Content-Type": "application/scim+json" },
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await previewApiRequest(
							client,
							"PATCH",
							`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
							{ body: bodyData },
							{
								command: "cf zero-trust access user-populations users update",
								path: "/accounts/{account_id}/access/user_populations/{user_population_id}/users/{user_id}",
								pathParams: {
									user_population_id: "user-population-id",
									user_id: "user-id",
								},
							}
						);
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["operations"] !== undefined)
					setNestedValue(
						bodyData,
						["Operations"],
						parseObjectArray(argv["operations"], "operations")
					);
				if (argv["schemas"] !== undefined)
					setNestedValue(bodyData, ["schemas"], argv["schemas"]);
				if (argv.dryRun) {
					await previewApiRequest(
						client,
						"PATCH",
						`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
						{ body: bodyData },
						{
							command: "cf zero-trust access user-populations users update",
							path: "/accounts/{account_id}/access/user_populations/{user_population_id}/users/{user_id}",
							pathParams: {
								user_population_id: "user-population-id",
								user_id: "user-id",
							},
						}
					);
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PATCH",
						`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
