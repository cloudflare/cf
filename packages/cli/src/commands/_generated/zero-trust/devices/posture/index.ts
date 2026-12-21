import $checks from "./checks/index.js";
import $integrations from "./integrations/index.js";
import $logs from "./logs/index.js";
import $rules from "./rules/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * posture command group
 * @generated from apis/overlays/zero-trust.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "posture",
	describe: "Operations for devices.posture",

	builder: (yargs) => {
		return yargs
			.command($checks)
			.command($integrations)
			.command($logs)
			.command($rules)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
