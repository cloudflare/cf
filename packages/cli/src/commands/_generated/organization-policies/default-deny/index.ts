import $accounts from "./accounts/index.js";
import $exclusions from "./exclusions/index.js";
import $get from "./get.js";
import $replace from "./replace.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * default-deny command group
 * @generated from apis/overlays/organization-policies.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "default-deny",
	describe: "Operations for default-deny",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($replace)
			.command($accounts)
			.command($exclusions)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
