import $capecs from "./capecs/index.js";
import $cwes from "./cwes/index.js";
import $epss from "./epss/index.js";
import $get from "./get.js";
import $list from "./list.js";
import $summary from "./summary.js";
import $timeseriesgroups from "./timeseries-groups.js";
import $timeseries from "./timeseries.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * cves command group
 * @generated from apis/overlays/radar.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "cves",
	describe: "Operations for cves",

	builder: (yargs) => {
		return yargs
			.command($get)
			.command($list)
			.command($summary)
			.command($timeseries)
			.command($timeseriesgroups)
			.command($capecs)
			.command($cwes)
			.command($epss)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
