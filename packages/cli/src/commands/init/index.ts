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
				"A directory with other files gets the same setup as cf dev and cf build, which offers to migrate a Wrangler config first. " +
				"When no directory is given, cf asks for one; non-interactive runs must pass it."
		),

	handler: async (argv) => {
		await initWorkers(toInitWorkersOptions(argv));
	},
};

export default initCommand;
