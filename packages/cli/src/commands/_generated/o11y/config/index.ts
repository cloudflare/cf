import $datasets from "./datasets/index.js";
import $effective from "./effective/index.js";
import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * config command group
 * @generated from apis/overlays/o11y.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "config",
	describe: "Operations for config",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($datasets)
			.command($effective)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
