import $create from "./create.js";
import $delete from "./delete.js";
import $get from "./get.js";
import $list from "./list.js";
import $oauthapps from "./oauth-apps/index.js";
import $pause from "./pause.js";
import $resume from "./resume.js";
import $update from "./update.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * integrations command group
 * @generated from apis/overlays/zero-trust.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "integrations",
	describe: "Operations for casb.integrations",

	builder: (yargs) => {
		return yargs
			.command($create)
			.command($delete)
			.command($get)
			.command($list)
			.command($pause)
			.command($resume)
			.command($update)
			.command($oauthapps)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
