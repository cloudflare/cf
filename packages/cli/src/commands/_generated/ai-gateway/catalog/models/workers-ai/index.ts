import $get from "./get.js";
import $schemas from "./schemas/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * workers-ai command group
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "workers-ai",
	describe: "Operations for catalog.models.workers-ai",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($schemas)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
