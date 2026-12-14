import { theme } from "../../lib/ui/index.js";
import { log } from "../../lib/ui/log.js";
import selfUpdateCommand from "../self-update/index.js";

/**
 * Hidden compatibility alias for `cf self-update`.
 * The command metadata intentionally stays under `cf self-update`.
 */
const updateAliasCommand: typeof selfUpdateCommand = {
	...selfUpdateCommand,
	command: "update [target]",
	describe: false,
	handler: async (argv) => {
		if (!argv.quiet) {
			log.info(
				`${theme.code("cf update")} is an alias for ${theme.code("cf self-update")}.`
			);
		}
		await selfUpdateCommand.handler(argv);
	},
};

export default updateAliasCommand;
