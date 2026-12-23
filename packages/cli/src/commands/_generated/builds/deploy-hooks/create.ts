import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/builds.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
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
				"$0 builds deploy-hooks create <worker>\n\nCreate an HTTP hook that starts a build for a selected Worker branch."
			)
			.positional("worker", {
				type: "string",
				description: "Name or script tag of the Worker.",
				demandOption: true,
			}),
		{
			branch: { type: "string", description: "Git branch name." },
			"deploy-hook-name": {
				type: "string",
				description: "Deploy hook name (1-58 characters).",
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
	command: "create <worker>",
	describe: "Create a deploy hook",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "builds deploy-hooks create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["branch"] === undefined) {
						argv["branch"] = await promptForRequiredField(
							"branch",
							"Git branch name."
						);
					}
					if (argv["deploy-hook-name"] === undefined) {
						argv["deploy-hook-name"] = await promptForRequiredField(
							"deploy-hook-name",
							"Deploy hook name (1-58 characters)."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf builds deploy-hooks create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { worker: String(argv["worker"] ?? "") },
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/deploy_hooks`,
								{ body: bodyData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/deploy_hooks`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["branch"] !== undefined)
					setNestedValue(bodyData, ["branch"], argv["branch"]);
				if (argv["deploy-hook-name"] !== undefined)
					setNestedValue(
						bodyData,
						["deploy_hook_name"],
						argv["deploy-hook-name"]
					);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf builds deploy-hooks create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { worker: String(argv["worker"] ?? "") },
						request: prepareApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/deploy_hooks`,
							{ body: bodyData }
						),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/deploy_hooks`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
