import selfUpdateCommand from "../self-update/index.js";

const selfUpgradeAliasCommand: typeof selfUpdateCommand = {
	...selfUpdateCommand,
	command: "self-upgrade [target]",
	describe: false,
};

export default selfUpgradeAliasCommand;
