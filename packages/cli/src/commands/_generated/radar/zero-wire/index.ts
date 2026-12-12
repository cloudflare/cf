import $briefings from "./briefings/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * zero-wire command group
 * @generated from apis/overlays/radar.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "zero-wire",
	describe: "Operations for zero-wire",

	builder: (yargs) => {
		return yargs
			.command($briefings)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
