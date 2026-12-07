import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * cwes command group
 * @generated from apis/overlays/radar.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "cwes",
	describe: "Operations for cves.cwes",

	builder: (yargs) => {
		return yargs.command($get).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
