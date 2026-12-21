import $defaultdeny from "./default-deny/index.js";
import $enforcetwofactor from "./enforce-twofactor/index.js";
import $list from "./list.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * organization-policies command
 * @generated from apis/overlays/organization-policies.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "organization-policies",
	describe: "organization-policies",

	builder: (yargs) => {
		return yargs
			.command($list)
			.command($defaultdeny)
			.command($enforcetwofactor)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
