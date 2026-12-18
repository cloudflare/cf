import $get from "./get.js";
import $globalgrants from "./global-grants/index.js";
import $users from "./users/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * oauth-apps command group
 * @generated from apis/overlays/zero-trust.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "oauth-apps",
	describe: "Operations for casb.integrations.oauth-apps",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($globalgrants)
			.command($users)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
