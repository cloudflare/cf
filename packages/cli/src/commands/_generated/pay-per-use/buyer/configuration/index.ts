import $edit from "./edit.js";
import $get from "./get.js";
import $replace from "./replace.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * configuration command group
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "configuration",
	describe: "Operations for buyer.configuration",

	builder: (yargs) => {
		return yargs
			.command($edit)
			.command($get)
			.command($replace)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
