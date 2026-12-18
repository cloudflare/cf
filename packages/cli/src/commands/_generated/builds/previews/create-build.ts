import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create-build command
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
	parseObjectArray,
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
				"$0 builds previews create-build <preview>\n\nTrigger a build for a single Preview."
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
			branch: {
				type: "string",
				description: "Git branch name (required if commit_hash not provided)",
			},
			"commit-hash": {
				type: "string",
				description: "Git commit hash (required if branch not provided)",
			},
			"seed-repo-branch": {
				type: "string",
				description: "Repository branch to seed.",
			},
			"seed-repo-files": {
				type: "string",
				description:
					'Files to add or replace for this build. Maximum 2. Provide as a JSON array of objects. Shape: [{"content": string, "filename": string, "isBase64"?: boolean, "replace"?: string}]. ? marks optional keys.',
			},
			"seed-repo-owner": {
				type: "string",
				description: "Repository owner or namespace.",
			},
			"seed-repo-path": {
				type: "string",
				description: "Path within the repository to seed.",
			},
			"seed-repo-provider": {
				type: "string",
				description: "Source control provider for the seed repository.",
				choices: ["github", "gitlab"],
			},
			"seed-repo-repository": {
				type: "string",
				description: "Repository name.",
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
	).check((argv) => {
		const groupSet = [
			"seed-repo-branch",
			"seed-repo-files",
			"seed-repo-owner",
			"seed-repo-path",
			"seed-repo-provider",
			"seed-repo-repository",
		].some((k) => argv[k] !== undefined);
		if (!argv.body && groupSet) {
			const missing = [
				"seed-repo-owner",
				"seed-repo-provider",
				"seed-repo-repository",
			].filter((k) => argv[k] === undefined);
			if (missing.length > 0) {
				throw new Error(
					`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --seed-repo-* flag is set`
				);
			}
		}
		return true;
	});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create-build <preview>",
	describe: "Create preview build",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "builds previews create-build",
				classification: {
					safeFlags: ["seed-repo-provider", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf builds previews create-build",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/builds/workers/${argv["worker"] == null ? "<worker>" : encodeURIComponent(String(argv["worker"]))}/previews/${argv["preview"] == null ? "<preview>" : encodeURIComponent(String(argv["preview"]))}/builds`,
						pathParams: {
							worker: String(argv["worker"] ?? ""),
							preview: String(argv["preview"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										branch: argv["branch"],
										commit_hash: argv["commit-hash"],
										seed_repo: {
											branch: argv["seed-repo-branch"],
											files: parseObjectArray(
												argv["seed-repo-files"],
												"seed-repo-files"
											),
											owner: argv["seed-repo-owner"],
											path: argv["seed-repo-path"],
											provider: argv["seed-repo-provider"],
											repository: argv["seed-repo-repository"],
										},
									}),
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
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/previews/${encodeURIComponent(String(argv["preview"]))}/builds`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["branch"] !== undefined)
					setNestedValue(bodyData, ["branch"], argv["branch"]);
				if (argv["commit-hash"] !== undefined)
					setNestedValue(bodyData, ["commit_hash"], argv["commit-hash"]);
				if (argv["seed-repo-branch"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "branch"],
						argv["seed-repo-branch"]
					);
				if (argv["seed-repo-files"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "files"],
						parseObjectArray(argv["seed-repo-files"], "seed-repo-files")
					);
				if (argv["seed-repo-owner"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "owner"],
						argv["seed-repo-owner"]
					);
				if (argv["seed-repo-path"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "path"],
						argv["seed-repo-path"]
					);
				if (argv["seed-repo-provider"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "provider"],
						argv["seed-repo-provider"]
					);
				if (argv["seed-repo-repository"] !== undefined)
					setNestedValue(
						bodyData,
						["seed_repo", "repository"],
						argv["seed-repo-repository"]
					);
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/builds/workers/${encodeURIComponent(String(argv["worker"]))}/previews/${encodeURIComponent(String(argv["preview"]))}/builds`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
