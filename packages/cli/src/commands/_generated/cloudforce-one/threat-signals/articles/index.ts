import $aggregaterelevance from "./aggregate-relevance.js";
import $aggregateseverity from "./aggregate-severity.js";
import $bulkedit from "./bulk-edit.js";
import $edit from "./edit.js";
import $getcontent from "./get-content.js";
import $get from "./get.js";
import $list from "./list.js";
import $processing from "./processing/index.js";
import $reprocess from "./reprocess.js";
import $skills from "./skills/index.js";
import $tags from "./tags/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * articles command group
 * @generated from apis/overlays/cloudforce-one.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "articles",
	describe: "Operations for threat-signals.articles",

	builder: (yargs) => {
		return yargs
			.command($aggregaterelevance)
			.command($aggregateseverity)
			.command($bulkedit)
			.command($edit)
			.command($get)
			.command($getcontent)
			.command($list)
			.command($reprocess)
			.command($processing)
			.command($skills)
			.command($tags)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
