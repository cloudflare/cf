import $bulkset from "./bulk-set.js";
import $generate from "./generate.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * psk command group
 * @generated from apis/overlays/magic-transit.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "psk",
	describe:
		"Generate a pre-shared key for one IPsec tunnel or set pre-shared keys for many",

	builder: (yargs) => {
		return yargs
			.command($bulkset)
			.command($generate)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
