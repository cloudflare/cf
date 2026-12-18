import operation from "../../../_operations/cloudforce-one/requests/metadata/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 cloudforce-one requests metadata list\n\nGet custom metadata fields available for the specified project type"
		)
		.option("project-type", {
			type: "string",
			description: "Project type",
			demandOption: true,
		})
		.option("request-type", {
			type: "string",
			description:
				"Filter fields to those applicable to this request type. Fields without request type restrictions are always included.",
		})
		.option("country", {
			type: "string",
			description: "Exclude fields restricted for this alpha-2 country code",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List metadata fields for an RFI type",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "cloudforce-one requests metadata list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					request_type: argv["request-type"],
					country: argv["country"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							project_type: argv["project-type"],
							...queryParams,
						},
						{
							command: "cf cloudforce-one requests metadata list",
							path: "/accounts/{account_id}/cloudforce-one/v2/requests/{project_type}/metadata",
							pathParams: { project_type: "project-type" },
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						account_id: accountId,
						project_type: argv["project-type"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
