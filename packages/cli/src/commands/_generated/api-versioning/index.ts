import $list from "./list.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * api-versioning command
 * @generated from apis/overlays/api-versioning.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "api-versioning",
	describe: "api-versioning",

	builder: (yargs) => {
		return yargs.command($list).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
