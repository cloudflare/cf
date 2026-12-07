import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * configuration command group
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "configuration",
	describe: "Operations for publisher.configuration",

	builder: (yargs) => {
		return yargs.command($get).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
