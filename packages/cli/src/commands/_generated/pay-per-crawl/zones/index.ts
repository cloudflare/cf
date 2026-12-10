import $eligibility from "./eligibility/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * zones command group
 * @generated from apis/overlays/pay-per-crawl.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "zones",
	describe: "Operations for zones",

	builder: (yargs) => {
		return yargs
			.command($eligibility)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
