import $create from "./create.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * activation command group
 * @generated from apis/overlays/wallets.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "activation",
	describe: "Operations for activation",

	builder: (yargs) => {
		return yargs
			.command($create)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
