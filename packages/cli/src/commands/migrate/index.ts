import { readdir } from "node:fs/promises";
import path from "node:path";
import { analyzeProject } from "../../lib/autoconfig.js";
import { success, theme } from "../../lib/ui/index.js";
import {
	findWranglerConfig,
	setUpProject,
} from "../../lib/wrangler-migration.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { Argv, CommandModule } from "yargs";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.positional("path", {
			type: "string",
			description: `Path to a Wrangler configuration file`,
		})
		.option("bundler", {
			choices: ["vite", "wrangler"] as const,
			description: `Fallback bundler, used when project setup doesn't require one (defaults to vite when @cloudflare/vite-plugin is declared, otherwise wrangler)`,
		})
		.option("dry-run", {
			type: "boolean",
			default: false,
			description: `Show the files that would change without writing them`,
		})
		.option("force", {
			type: "boolean",
			default: false,
			description: `No longer needed: cf migrate names uncommitted Git changes instead of stopping`,
		})
		.option("install", {
			type: "boolean",
			default: true,
			description: `Install the packages the migrated project needs and run project setup (use --no-install to skip both)`,
		});
}

type MigrateArgs = InferArgs<typeof builder>;

/**
 * Checks whether a directory has nothing to set up: no entries other than `.git`.
 *
 * @param directory The directory to check
 * @returns Whether the directory is empty
 */
async function isEmptyDirectory(directory: string): Promise<boolean> {
	const entries = await readdir(directory);
	return entries.every((entry) => entry === ".git");
}

const migrateCommand: CommandModule<CommonYargsOptions, MigrateArgs> = {
	command: "migrate [path]",
	describe: "Migrate an existing project to cf",
	builder,
	handler: async (args) => {
		const cwd = process.cwd();
		const configPath =
			args.path === undefined
				? await findWranglerConfig(cwd)
				: path.resolve(cwd, args.path);
		const projectPath =
			configPath === undefined ? cwd : path.dirname(configPath);

		const details = await analyzeProject(projectPath, {
			wranglerConfigPath: configPath,
		});
		if (!details) {
			if (configPath !== undefined) {
				throw new Error(
					`cf could not detect the project that ${path.basename(configPath)} belongs to.`
				);
			}
			throw new Error(
				(await isEmptyDirectory(cwd))
					? `Nothing to set up here. Run ${theme.code("cf init")} to create a Worker.`
					: `cf could not detect a project to set up in ${cwd}.`
			);
		}
		if (details.configured) {
			throw new Error(
				`Cannot migrate because ${path.join(projectPath, "cloudflare.config.ts")} already exists. Inspect and finish the existing migration; it will not be overwritten.`
			);
		}

		const summary = await setUpProject(details, {
			bundler: args.bundler,
			dryRun: args["dry-run"],
			installDependencies: args.install,
		});
		// A migration reports its own result; plain setup only has autoconfig's plan above
		if (summary.wranglerMigration === undefined && !args["dry-run"]) {
			console.error(`\n${success("Setup complete.")}`);
		}
	},
};

export default migrateCommand;
