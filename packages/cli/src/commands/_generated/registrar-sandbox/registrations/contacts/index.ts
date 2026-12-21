import $cancelupdate from "./cancel-update.js";
import $getupdatestatus from "./get-update-status.js";
import $get from "./get.js";
import $update from "./update.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * contacts command group
 * @generated from apis/overlays/registrar-sandbox.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "contacts",
	describe: "Operations for registrations.contacts",

	builder: (yargs) => {
		return yargs
			.command($cancelupdate)
			.command($get)
			.command($getupdatestatus)
			.command($update)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
