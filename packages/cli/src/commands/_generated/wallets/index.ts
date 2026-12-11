import $activation from "./activation/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * wallets command
 * @generated from apis/overlays/wallets.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "wallets",
	describe: "wallets",

	builder: (yargs) => {
		return yargs
			.command($activation)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
