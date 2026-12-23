import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * schemas command group
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "schemas",
	describe: "Operations for catalog.models.workers-ai.schemas",

	builder: (yargs) => {
		return yargs.command($get).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
