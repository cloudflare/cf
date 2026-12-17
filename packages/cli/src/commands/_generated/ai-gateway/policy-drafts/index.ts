import $commit from "./commit.js";
import $create from "./create.js";
import $deleteall from "./delete-all.js";
import $delete from "./delete.js";
import $get from "./get.js";
import $list from "./list.js";
import $update from "./update.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * policy-drafts command group
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "policy-drafts",
	describe:
		"Stage policy changes, test them with simulate, and commit the ones you choose",

	builder: (yargs) => {
		return yargs
			.command($commit)
			.command($create)
			.command($delete)
			.command($deleteall)
			.command($get)
			.command($list)
			.command($update)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
