import $bind from "./bind.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * mtls command group
 * @generated from apis/overlays/hyperdrive.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "mtls",
	describe: "Operations for mtls",

	builder: (yargs) => {
		return yargs.command($bind).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
