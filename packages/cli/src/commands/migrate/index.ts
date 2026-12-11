import {
	resolveWranglerConfigPath,
	runWranglerMigration,
} from "../../lib/wrangler-migration.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { Argv, CommandModule } from "yargs";
import { markFilePathOptions } from "#lib/file-options.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	markFilePathOptions(yargs, "wrangler-config");
	return yargs
		.option("wrangler-config", {
			type: "string",
			description: `Path to the Wrangler configuration file to migrate (defaults to the wrangler.json, wrangler.jsonc or wrangler.toml in the current directory)`,
			requiresArg: true,
			coerce: (configPath: string | string[]) => {
				if (Array.isArray(configPath)) {
					throw new Error("--wrangler-config can only be specified once.");
				}
				return configPath;
			},
		})
		.option("dry-run", {
			type: "boolean",
			default: false,
			description: `Show the files that would change without writing them`,
		})
		.option("force", {
			type: "boolean",
			default: false,
			description: `Run even if the Git worktree is not clean`,
		});
}

type MigrateArgs = InferArgs<typeof builder>;

const migrateCommand: CommandModule<CommonYargsOptions, MigrateArgs> = {
	command: "migrate",
	describe: "Migrate a Wrangler project to cf",
	builder,
	handler: async (args) => {
		const configPath = await resolveWranglerConfigPath(args["wrangler-config"]);
		await runWranglerMigration(configPath, {
			dryRun: args["dry-run"],
			force: args.force,
		});
	},
};

export default migrateCommand;
