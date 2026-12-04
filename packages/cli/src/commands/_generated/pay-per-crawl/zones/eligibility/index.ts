import $bulkedit from "./bulk-edit.js";
import $bulkget from "./bulk-get.js";
import $get from "./get.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * eligibility command group
 * @generated from apis/overlays/pay-per-crawl.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "eligibility",
	describe: "Operations for zones.eligibility",

	builder: (yargs) => {
		return yargs
			.command($bulkedit)
			.command($bulkget)
			.command($get)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
