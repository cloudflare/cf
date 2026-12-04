import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * balance command group
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "balance",
	describe: "Operations for publisher.balance",

	builder: (yargs) => {
		return yargs.command($get).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
