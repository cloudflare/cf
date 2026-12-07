import $delete from "./delete.js";
import $get from "./get.js";
import $replace from "./replace.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * profile command group
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "profile",
	describe: "Operations for priority-intelligence.profile",

	builder: (yargs) => {
		return yargs
			.command($delete)
			.command($get)
			.command($replace)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
