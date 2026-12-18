import $list from "./list.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * refs command group
 * @generated from apis/overlays/artifacts.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "refs",
	describe: "Operations for namespaces.repos.refs",

	builder: (yargs) => {
		return yargs.command($list).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
