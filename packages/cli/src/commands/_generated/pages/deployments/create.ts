import operation from "../../_operations/pages/deployments/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/pages.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import {
	formFile,
	readFileForFlag,
	readMultipartFile,
} from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 pages deployments create <project-name>\n\nCreate a Cloudflare Pages deployment from a Git branch or Direct Upload manifest. Git repositories must already be authorized in Cloudflare Pages."
			)
			.positional("project-name", {
				type: "string",
				description:
					"Name of the Pages project. Must begin with a lowercase letter or digit and contain only lowercase letters, digits, and hyphens.",
				demandOption: true,
			}),
		{
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
			branch: {
				type: "string",
				description:
					"Git branch to deploy. Uses the branch's `HEAD`; defaults to the project's production branch.",
			},
			"commit-dirty": {
				type: "string",
				description:
					"Whether the associated Git working tree has uncommitted changes. Provide `true` or `false`.",
			},
			"commit-hash": {
				type: "string",
				description: "Git commit SHA associated with the deployment.",
			},
			"commit-message": {
				type: "string",
				description: "Git commit message associated with the deployment.",
			},
			manifest: {
				type: "string",
				description:
					"JSON-encoded object mapping paths relative to the deployment root, each starting with `/`, to the corresponding asset upload `key`. Each asset ID is the first 32 lowercase hex characters of `BLAKE3(base64(file bytes) + extension)`, where `extension` is the file extension without the leading dot (or the empty string if none). For example, the asset ID for `hello.txt` containing `Hello, World!` with no trailing newline is `7d210d8a1c7bde2e87e5d0e0a8d701ba`. Required for Direct Upload deployments. Maximum 20,000 entries. ",
			},
			"pages-build-output-dir": {
				type: "string",
				description: "The build output directory path.",
			},
			"wrangler-config-hash": {
				type: "string",
				description:
					"Hash of the Wrangler configuration file used for this deployment.",
			},
			redirects: {
				type: "string",
				requiresArg: true,
				description:
					"File path for the `_redirects` form field. Redirects configuration file for the deployment.",
				allowFile: false,
			},
			"routes-json": {
				type: "string",
				requiresArg: true,
				description:
					"File path for the `_routes.json` form field. Routes configuration file defining routing rules.",
				allowFile: false,
			},
			"worker-bundle": {
				type: "string",
				requiresArg: true,
				description:
					"File path for the `_worker.bundle` form field. Worker bundle file in multipart/form-data format. Mutually exclusive with `_worker.js`.\nCannot specify both `_worker.js` and `_worker.bundle` in the same request.\nMaximum size: 25 MiB.\n",
				allowFile: false,
			},
			"worker-js": {
				type: "string",
				requiresArg: true,
				description:
					"File path for the `_worker.js` form field. Worker JavaScript file. Mutually exclusive with `_worker.bundle`.\nCannot specify both `_worker.js` and `_worker.bundle` in the same request.\n",
				allowFile: false,
			},
			"functions-filepath-routing-config-json": {
				type: "string",
				requiresArg: true,
				description:
					"File path for the `functions-filepath-routing-config.json` form field. Functions routing configuration file.",
				allowFile: false,
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <project-name>",
	describe: "Create a Pages deployment",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "pages deployments create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (
					argv.file !== undefined ||
					argv.body !== undefined ||
					argv["branch"] !== undefined ||
					argv["commit-dirty"] !== undefined ||
					argv["commit-hash"] !== undefined ||
					argv["commit-message"] !== undefined ||
					argv["manifest"] !== undefined ||
					argv["pages-build-output-dir"] !== undefined ||
					argv["wrangler-config-hash"] !== undefined ||
					argv["redirects"] !== undefined ||
					argv["routes-json"] !== undefined ||
					argv["worker-bundle"] !== undefined ||
					argv["worker-js"] !== undefined ||
					argv["functions-filepath-routing-config-json"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("_headers", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("_headers", argv.body);
					}
					if (argv["branch"] !== undefined)
						formData.append("branch", String(argv["branch"]));
					if (argv["commit-dirty"] !== undefined)
						formData.append("commit_dirty", String(argv["commit-dirty"]));
					if (argv["commit-hash"] !== undefined)
						formData.append("commit_hash", String(argv["commit-hash"]));
					if (argv["commit-message"] !== undefined)
						formData.append("commit_message", String(argv["commit-message"]));
					if (argv["manifest"] !== undefined)
						formData.append("manifest", String(argv["manifest"]));
					if (argv["pages-build-output-dir"] !== undefined)
						formData.append(
							"pages_build_output_dir",
							String(argv["pages-build-output-dir"])
						);
					if (argv["wrangler-config-hash"] !== undefined)
						formData.append(
							"wrangler_config_hash",
							String(argv["wrangler-config-hash"])
						);
					if (argv["redirects"] !== undefined) {
						formData.append(
							"_redirects",
							readMultipartFile(argv["redirects"], "redirects")
						);
					}
					if (argv["routes-json"] !== undefined) {
						formData.append(
							"_routes.json",
							readMultipartFile(argv["routes-json"], "routes-json")
						);
					}
					if (argv["worker-bundle"] !== undefined) {
						formData.append(
							"_worker.bundle",
							readMultipartFile(argv["worker-bundle"], "worker-bundle")
						);
					}
					if (argv["worker-js"] !== undefined) {
						formData.append(
							"_worker.js",
							readMultipartFile(argv["worker-js"], "worker-js")
						);
					}
					if (argv["functions-filepath-routing-config-json"] !== undefined) {
						formData.append(
							"functions-filepath-routing-config.json",
							readMultipartFile(
								argv["functions-filepath-routing-config-json"],
								"functions-filepath-routing-config-json"
							)
						);
					}
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf pages deployments create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"project-name": String(argv["project-name"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/pages/projects/${encodeURIComponent(String(argv["project-name"]))}/deployments`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/pages/projects/${encodeURIComponent(String(argv["project-name"]))}/deployments`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = argv.body;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf pages deployments create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								"project-name": String(argv["project-name"] ?? ""),
							},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/pages/projects/${encodeURIComponent(String(argv["project-name"]))}/deployments`,
								{
									body: bodyData,
									headers: { "Content-Type": "multipart/form-data" },
								}
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/pages/projects/${encodeURIComponent(String(argv["project-name"]))}/deployments`,
							{
								body: bodyData,
								headers: { "Content-Type": "multipart/form-data" },
							}
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.dryRun) {
					await formatDryRun({
						command: "cf pages deployments create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { "project-name": String(argv["project-name"] ?? "") },
						request: client.prepare(operation, {
							account_id: accountId,
							project_name: argv["project-name"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						account_id: accountId,
						project_name: argv["project-name"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
