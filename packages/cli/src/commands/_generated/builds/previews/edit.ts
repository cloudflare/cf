import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/builds.ts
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
	parseJsonMap,
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 builds previews edit <preview>\n\nUpdate a single Preview of a Worker. Supports partial updates to the tracked branch, the automation flags, and the build settings."
			)
			.positional("preview", {
				type: "string",
				description: "ID of the Preview.",
				demandOption: true,
			}),
		{
			worker: {
				type: "string",
				description: "Script tag of the Worker.",
				demandOption: true,
			},
			"auto-build": {
				type: "boolean",
				description:
					"Whether pushes to the git branch build this Preview. Deploy hooks, manual builds, and retries run regardless of this setting.",
			},
			"auto-delete": {
				type: "boolean",
				description:
					"Whether deleting the git branch also deletes this Preview.",
			},
			branch: { type: "string", description: "Git branch this Preview tracks" },
			"settings-build-caching-enabled": {
				type: "boolean",
				description:
					"Whether builds reuse cached dependencies and build artifacts.",
				defaultDescription: "false",
			},
			"settings-build-command": {
				type: "string",
				description: "Command to build the Worker.",
			},
			"settings-build-token-uuid": {
				type: "string",
				description: "UUID of the build token used when deploying the Worker.",
			},
			"settings-deploy-command": {
				type: "string",
				description: "Command to deploy the Worker.",
			},
			"settings-environment-variables": {
				type: "string",
				description:
					'Environment variable updates. Set the variable entry to null to delete it. Provide as a JSON object. Shape: {"<key>": ({...} | null)}.',
			},
			"settings-path-excludes": {
				type: "string",
				array: true,
				description: "Path patterns that must not start builds.",
			},
			"settings-path-includes": {
				type: "string",
				array: true,
				description: "Path patterns that can start builds.",
				defaultDescription: '["*"]',
			},
			"settings-root-directory": {
				type: "string",
				description:
					"Repository directory in which build and deploy commands run.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for updating a Preview. At least one field must be provided, and omitted fields are left unchanged.",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <preview>",
	describe: "Update preview",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "builds previews edit",
				classification: {
					safeFlags: [
						"auto-build",
						"auto-delete",
						"settings-build-caching-enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf builds previews edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/builds/workers/${argv["worker"] == null ? "<worker>" : encodeURIComponent(String(argv["worker"]))}/previews/${argv["preview"] == null ? "<preview>" : encodeURIComponent(String(argv["preview"]))}`,
						pathParams: {
							worker: String(argv["worker"] ?? ""),
							preview: String(argv["preview"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											auto_build: argv["auto-build"],
											auto_delete: argv["auto-delete"],
											branch: argv["branch"],
											settings: {
												build_caching_enabled:
													argv["settings-build-caching-enabled"],
												build_command: argv["settings-build-command"],
												build_token_uuid: argv["settings-build-token-uuid"],
												deploy_command: argv["settings-deploy-command"],
												environment_variables: parseJsonMap(
													argv["settings-environment-variables"],
													"settings-environment-variables"
												),
												path_excludes: argv["settings-path-excludes"],
												path_includes: argv["settings-path-includes"],
												root_directory: argv["settings-root-directory"],
											},
										},
										[["settings", "environment_variables"]]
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
						requestApi<unknown>(
							client,
							"PATCH",
							`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/previews/${encodeURIComponent(String(argv["preview"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["auto-build"] !== undefined)
					setNestedValue(bodyData, ["auto_build"], argv["auto-build"]);
				if (argv["auto-delete"] !== undefined)
					setNestedValue(bodyData, ["auto_delete"], argv["auto-delete"]);
				if (argv["branch"] !== undefined)
					setNestedValue(bodyData, ["branch"], argv["branch"]);
				if (argv["settings-build-caching-enabled"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "build_caching_enabled"],
						argv["settings-build-caching-enabled"]
					);
				if (argv["settings-build-command"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "build_command"],
						argv["settings-build-command"]
					);
				if (argv["settings-build-token-uuid"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "build_token_uuid"],
						argv["settings-build-token-uuid"]
					);
				if (argv["settings-deploy-command"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "deploy_command"],
						argv["settings-deploy-command"]
					);
				if (argv["settings-environment-variables"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "environment_variables"],
						parseJsonMap(
							argv["settings-environment-variables"],
							"settings-environment-variables"
						)
					);
				if (argv["settings-path-excludes"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "path_excludes"],
						argv["settings-path-excludes"]
					);
				if (argv["settings-path-includes"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "path_includes"],
						argv["settings-path-includes"]
					);
				if (argv["settings-root-directory"] !== undefined)
					setNestedValue(
						bodyData,
						["settings", "root_directory"],
						argv["settings-root-directory"]
					);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PATCH",
						`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/previews/${encodeURIComponent(String(argv["preview"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
