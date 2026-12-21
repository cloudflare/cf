import $create from "./create.js";
import $delete from "./delete.js";
import $get from "./get.js";
import $records from "./records/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * batch command group
 * @generated from apis/overlays/browser-run.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "batch",
	describe: "Operations for batch",

	builder: (yargs) => {
		return yargs
			.command($create)
			.command($delete)
			.command($get)
			.command($records)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
