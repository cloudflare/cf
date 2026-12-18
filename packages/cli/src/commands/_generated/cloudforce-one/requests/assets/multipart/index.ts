import $complete from "./complete.js";
import $create from "./create.js";
import $delete from "./delete.js";
import $upload from "./upload.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * multipart command group
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "multipart",
	describe: "Operations for requests.assets.multipart",

	builder: (yargs) => {
		return yargs
			.command($complete)
			.command($create)
			.command($delete)
			.command($upload)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
