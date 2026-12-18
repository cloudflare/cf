import operation from "../../_operations/load-balancers/searches/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/load-balancers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 load-balancers searches list\n\nSearch for Load Balancing resources."
		)
		.option("query", { type: "string", description: "Search query term." })
		.option("references", {
			type: "string",
			description:
				'The type of references to include. "*" to include both referral and referrer references. "" to not include any reference information.',
			choices: ["", "*", "referral", "referrer"],
		})
		.option("page", { type: "number", description: "Page" })
		.coerce("page", finiteNumber("--page"))
		.option("per-page", { type: "number", description: "Per page" })
		.coerce("per-page", finiteNumber("--per-page"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "Search Resources",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "load-balancers searches list",
				classification: {
					safeFlags: ["references", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					query: argv["query"],
					references: argv["references"],
					page: argv["page"],
					per_page: argv["per-page"],
				};
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{ account_id: accountId, ...queryParams },
						{
							command: "cf load-balancers searches list",
							path: "/accounts/{account_id}/load_balancers/search",
							pathParams: {},
							query: true,
						}
					);
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { account_id: accountId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
