import $list from "./list.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * suggestions command group
 * @generated from apis/overlays/tags.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "suggestions",
	describe: "Operations for suggestions",

	builder: (yargs) => {
		return yargs.command($list).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
