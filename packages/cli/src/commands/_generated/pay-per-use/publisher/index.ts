import $balance from "./balance/index.js";
import $configuration from "./configuration/index.js";
import $suggestedpricing from "./suggested-pricing/index.js";
import $usagestats from "./usage-stats/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * publisher command group
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "publisher",
	describe: "Operations for publisher",

	builder: (yargs) => {
		return yargs
			.command($balance)
			.command($configuration)
			.command($suggestedpricing)
			.command($usagestats)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
