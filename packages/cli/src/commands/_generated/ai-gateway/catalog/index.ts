import $models from "./models/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * catalog command group
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "catalog",
	describe: "Operations for catalog",

	builder: (yargs) => {
		return yargs
			.command($models)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
