import operation from "../../../_operations/user/load-balancers/regions/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/user.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 user load-balancers regions list\n\nList all region mappings in the user context."
		)
		.option("subdivision-code", {
			type: "string",
			description: "Two-letter subdivision code followed in ISO 3166-2.",
		})
		.option("country-code", {
			type: "string",
			description: "Two-letter alpha-2 country code as defined in ISO 3166-1.",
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
	describe: "List Regions",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "user load-balancers regions list",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					subdivision_code: argv["subdivision-code"],
					country_code: argv["country-code"],
				};
				const client = await createCommandClient(argv);

				if (argv.dryRun) {
					await client.preview(operation, queryParams, {
						command: "cf user load-balancers regions list",
						path: "/user/load_balancers/regions",
						pathParams: {},
						query: true,
					});
					return;
				}
				const result = await withProgress(`Loading`, async () =>
					client.send(operation, queryParams)
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
