import $get from "./get.js";
import $list from "./list.js";
import $schemas from "./schemas/index.js";
import $workersai from "./workers-ai/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * models command group
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "models",
	describe: "Operations for catalog.models",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($list)
			.command($schemas)
			.command($workersai)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
