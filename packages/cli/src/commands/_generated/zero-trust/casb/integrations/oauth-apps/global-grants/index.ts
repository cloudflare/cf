import $list from "./list.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * global-grants command group
 * @generated from apis/overlays/zero-trust.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "global-grants",
	describe: "Operations for casb.integrations.oauth-apps.global-grants",

	builder: (yargs) => {
		return yargs.command($list).demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
