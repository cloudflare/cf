import $configuration from "./configuration/index.js";
import $usagestats from "./usage-stats/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * buyer command group
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "buyer",
	describe: "Operations for buyer",

	builder: (yargs) => {
		return yargs
			.command($configuration)
			.command($usagestats)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
