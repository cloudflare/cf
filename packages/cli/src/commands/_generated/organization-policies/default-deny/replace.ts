import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * replace command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 organization-policies default-deny replace <organization-id>\n\nAccept desired intent, not proof of Account application or edge protection. Only a validated enabled:true request consults the selected-Org enable Gate. The JSON request body is limited to 65,536 bytes (64 KiB) on the wire, including whitespace and escape sequences; exceeding that limit returns HTTP 413 independently of the 1,000 initial-exclusion limit."
			)
			.positional("organization-id", {
				type: "string",
				description:
					"Lowercase hexadecimal tag of the selected root or Sub-Org.",
				demandOption: true,
			}),
		{
			"if-policy-revision": {
				type: "string",
				description:
					"Expected local policy edit revision; 0 means no local policy.",
				demandOption: true,
			},
			enabled: {
				type: "boolean",
				description:
					"Variant descriptions:\n- `true`: Must be true to request default-deny On intent.\n- `false`: Must be false to request lock-only policy disablement.",
			},
			"initial-excluded-account-ids": {
				type: "string",
				array: true,
				description:
					"Whole-Account exclusions committed atomically on first enable.",
			},
			"risk-acknowledged": {
				type: "boolean",
				description:
					"Required acknowledgement of the default-deny traffic risk.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). JSON body of at most 65,536 bytes, including whitespace and escapes.",
			},
		}
	).implies("initial-excluded-account-ids", ["risk-acknowledged"]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "replace <organization-id>",
	describe: "Enable or disable the default-deny policy",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "organization-policies default-deny replace",
				classification: {
					safeFlags: ["enabled", "risk-acknowledged", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["if-policy-revision"] !== undefined)
					headers["If-Policy-Revision"] = String(argv["if-policy-revision"]);
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["enabled"] === undefined) {
						throw new Error(
							"--enabled is required (or pass --body with this field set)."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf organization-policies default-deny replace",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "PUT",
							pathParams: {
								"organization-id": String(argv["organization-id"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"PUT",
								`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/default-deny`,
								{
									body: bodyData,
									headers:
										Object.keys(headers).length > 0 ? headers : undefined,
								}
							),
						});
						return;
					}
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/default-deny`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["enabled"] !== undefined)
					setNestedValue(bodyData, ["enabled"], argv["enabled"]);
				if (argv["initial-excluded-account-ids"] !== undefined)
					setNestedValue(
						bodyData,
						["initial_excluded_account_ids"],
						argv["initial-excluded-account-ids"]
					);
				if (argv["risk-acknowledged"] !== undefined)
					setNestedValue(
						bodyData,
						["risk_acknowledged"],
						argv["risk-acknowledged"]
					);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf organization-policies default-deny replace",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						pathParams: {
							"organization-id": String(argv["organization-id"] ?? ""),
						},
						request: prepareApiRequest(
							client,
							"PUT",
							`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/default-deny`,
							{
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}
						),
					});
					return;
				}
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/organizations/${encodeURIComponent(String(argv["organization-id"]))}/policies/default-deny`,
						{
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
