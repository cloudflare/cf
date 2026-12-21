import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * effective command group
 * @generated from apis/overlays/o11y.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "effective",
	describe: "Operations for config.effective",

	builder: (yargs) => {
		return yargs.command($get).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
