import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf containers ssh",
	name: "ssh",
	fullPath: ["containers", "ssh"],
	category: "action",
	description: "SSH into a container.",
	usage: "cf containers ssh <id> [--stdio] [-- <command...>]",
	arguments: [
		{
			name: "id",
			position: 0,
			type: "string",
			required: true,
			description: "ID of the container instance",
		},
		{
			name: "ssh-command",
			position: 1,
			type: "string",
			required: false,
			description: "Command and arguments to run in the container",
		},
	],
	options: [
		{
			name: "tty",
			alias: "t",
			type: "boolean",
			required: false,
			description:
				"Allocate a pseudo-terminal. By default, one is allocated when stdin and stdout are terminals",
		},
		{
			name: "stdio",
			type: "boolean",
			required: false,
			description: "Proxy SSH traffic over stdin/stdout",
		},
		{
			name: "dry-run",
			type: "boolean",
			required: false,
			description: "Parse arguments and show the command without executing it",
			default: false,
		},
	],
} satisfies LeafCommandMeta;
