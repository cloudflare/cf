import { initBuilder, initWorkers, toInitWorkersOptions } from "./workers.js";
import type { CommonYargsOptions } from "../../lib/cli-types.js";
import type { InitArgs } from "./workers.js";
import type { Argv, CommandModule } from "yargs";

const initCommand: CommandModule<CommonYargsOptions, InitArgs> & {
	describe: string;
} = {
	command: "init [directory]",
	describe: "Create a new Cloudflare project or set up an existing one",

	builder: (yargs: Argv<CommonYargsOptions>) =>
		initBuilder(yargs).epilogue(
			"An empty directory, or one containing only .git, receives a new hello-world Worker. " +
				"A directory with an existing project is set up for Cloudflare instead, unless it already is; if it has a Wrangler config, cf offers to migrate it first. " +
				"Use --from-worker <worker-name> to download a deployed Worker into a new or empty directory; when the directory is omitted, it defaults to the Worker name. " +
				"Otherwise, when no directory is given, cf asks for one; non-interactive runs must pass it."
		),

	handler: async (argv) => {
		await initWorkers(toInitWorkersOptions(argv));
	},
};

export default initCommand;
