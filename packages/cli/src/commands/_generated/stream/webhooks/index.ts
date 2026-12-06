import $delete from "./delete.js";
import $get from "./get.js";
import $replace from "./replace.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * webhooks command group
 * @generated from apis/overlays/stream.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "webhooks",
	describe:
		"Webhook notifications for video lifecycle events (ready, error, etc.)",

	builder: (yargs) => {
		return yargs
			.command($delete)
			.command($get)
			.command($replace)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
