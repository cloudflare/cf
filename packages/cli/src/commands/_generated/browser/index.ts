import $watermarks from "./watermarks/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * browser command
 * @generated from apis/overlays/browser.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "browser",
	describe: "browser",

	builder: (yargs) => {
		return yargs
			.command($watermarks)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
