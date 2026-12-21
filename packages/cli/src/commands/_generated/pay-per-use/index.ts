import $buyer from "./buyer/index.js";
import $deals from "./deals/index.js";
import $enabledpublishers from "./enabled-publishers/index.js";
import $publisher from "./publisher/index.js";
import $publishers from "./publishers/index.js";
import $usagereports from "./usage-reports/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * pay-per-use command
 * @generated from apis/overlays/pay-per-use.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "pay-per-use",
	describe: "pay-per-use",

	builder: (yargs) => {
		return yargs
			.command($buyer)
			.command($deals)
			.command($enabledpublishers)
			.command($publisher)
			.command($publishers)
			.command($usagereports)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
