import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseObjectArray,
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { markFilePathOptions } from "#lib/file-options.js";
import { readFileForFlag } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	markFilePathOptions(yargs, "file");
	return yargs
		.usage(
			"$0 zero-trust access user-populations users replace <user-id>\n\nReplaces a SCIM user in a user population."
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
		.option("active", { type: "boolean", description: "The active field" })
		.option("display-name", {
			type: "string",
			description: "The displayName field",
		})
		.option("emails", {
			type: "string",
			description:
				'The emails field. Provide as a JSON array of objects. Shape: [{"primary"?: boolean, "type"?: string, "value"?: string}]. ? marks optional keys.',
		})
		.option("external-id", {
			type: "string",
			description: "The externalId field",
		})
		.option("meta-created", {
			type: "string",
			description: "The meta.created field",
		})
		.option("meta-last-modified", {
			type: "string",
			description: "The meta.lastModified field",
		})
		.option("meta-location", {
			type: "string",
			description: "The meta.location field",
		})
		.option("meta-resource-type", {
			type: "string",
			description: "The meta.resourceType field",
		})
		.option("meta-version", {
			type: "string",
			description: "The meta.version field",
		})
		.option("name-family-name", {
			type: "string",
			description: "The name.familyName field",
		})
		.option("name-formatted", {
			type: "string",
			description: "The name.formatted field",
		})
		.option("name-given-name", {
			type: "string",
			description: "The name.givenName field",
		})
		.option("name-honorific-prefix", {
			type: "string",
			description: "The name.honorificPrefix field",
		})
		.option("name-honorific-suffix", {
			type: "string",
			description: "The name.honorificSuffix field",
		})
		.option("name-middle-name", {
			type: "string",
			description: "The name.middleName field",
		})
		.option("schemas", {
			type: "string",
			array: true,
			description: "The SCIM schemas that apply to this resource.",
		})
		.option("user-name", { type: "string", description: "The userName field" })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). A SCIM User resource. Additional SCIM extension attributes are supported.",
		})
		.option("file", {
			type: "string",
			description: "Path to a file to upload as the request body",
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <user-id>",
	describe: "Replace a user population user",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access user-populations users replace",
				classification: {
					safeFlags: ["active", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf zero-trust access user-populations users replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/access/user_populations/${argv["user-population-id"] == null ? "<user-population-id>" : encodeURIComponent(String(argv["user-population-id"]))}/users/${argv["user-id"] == null ? "<user-id>" : encodeURIComponent(String(argv["user-id"]))}`,
						pathParams: {
							"user-population-id": String(argv["user-population-id"] ?? ""),
							"user-id": String(argv["user-id"] ?? ""),
						},
						bodyKind: argv.file !== undefined ? "octet-stream" : "json",
						body:
							argv.file !== undefined
								? { file: argv.file }
								: argv.body !== undefined
									? parseBody(argv.body)
									: compactBody({
											active: argv["active"],
											displayName: argv["display-name"],
											emails: parseObjectArray(argv["emails"], "emails"),
											externalId: argv["external-id"],
											meta: {
												created: argv["meta-created"],
												lastModified: argv["meta-last-modified"],
												location: argv["meta-location"],
												resourceType: argv["meta-resource-type"],
												version: argv["meta-version"],
											},
											name: {
												familyName: argv["name-family-name"],
												formatted: argv["name-formatted"],
												givenName: argv["name-given-name"],
												honorificPrefix: argv["name-honorific-prefix"],
												honorificSuffix: argv["name-honorific-suffix"],
												middleName: argv["name-middle-name"],
											},
											schemas: argv["schemas"],
											userName: argv["user-name"],
										}),
					});
					return;
				}
				const parsedBody =
					argv.file !== undefined
						? undefined
						: argv.body !== undefined
							? parseBody(argv.body)
							: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.file !== undefined) {
					const fileContent = readFileForFlag(argv.file);
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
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
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["active"] !== undefined)
					setNestedValue(bodyData, ["active"], argv["active"]);
				if (argv["display-name"] !== undefined)
					setNestedValue(bodyData, ["displayName"], argv["display-name"]);
				if (argv["emails"] !== undefined)
					setNestedValue(
						bodyData,
						["emails"],
						parseObjectArray(argv["emails"], "emails")
					);
				if (argv["external-id"] !== undefined)
					setNestedValue(bodyData, ["externalId"], argv["external-id"]);
				if (argv["meta-created"] !== undefined)
					setNestedValue(bodyData, ["meta", "created"], argv["meta-created"]);
				if (argv["meta-last-modified"] !== undefined)
					setNestedValue(
						bodyData,
						["meta", "lastModified"],
						argv["meta-last-modified"]
					);
				if (argv["meta-location"] !== undefined)
					setNestedValue(bodyData, ["meta", "location"], argv["meta-location"]);
				if (argv["meta-resource-type"] !== undefined)
					setNestedValue(
						bodyData,
						["meta", "resourceType"],
						argv["meta-resource-type"]
					);
				if (argv["meta-version"] !== undefined)
					setNestedValue(bodyData, ["meta", "version"], argv["meta-version"]);
				if (argv["name-family-name"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "familyName"],
						argv["name-family-name"]
					);
				if (argv["name-formatted"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "formatted"],
						argv["name-formatted"]
					);
				if (argv["name-given-name"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "givenName"],
						argv["name-given-name"]
					);
				if (argv["name-honorific-prefix"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "honorificPrefix"],
						argv["name-honorific-prefix"]
					);
				if (argv["name-honorific-suffix"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "honorificSuffix"],
						argv["name-honorific-suffix"]
					);
				if (argv["name-middle-name"] !== undefined)
					setNestedValue(
						bodyData,
						["name", "middleName"],
						argv["name-middle-name"]
					);
				if (argv["schemas"] !== undefined)
					setNestedValue(bodyData, ["schemas"], argv["schemas"]);
				if (argv["user-name"] !== undefined)
					setNestedValue(bodyData, ["userName"], argv["user-name"]);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/access/user_populations/${encodeURIComponent(String(argv["user-population-id"]))}/users/${encodeURIComponent(String(argv["user-id"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
