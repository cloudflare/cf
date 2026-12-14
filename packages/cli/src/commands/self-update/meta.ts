import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf self-update",
		name: "self-update",
		fullPath: ["self-update"],
		category: "action",
		description: "Update the current installation of cf",
		usage: "cf self-update [target] [options]",
		search: { keywords: ["update", "upgrade", "self-upgrade"] },
		arguments: [
			{
				name: "target",
				position: 0,
				type: "string",
				required: false,
				description: "Release tag or exact version to install",
			},
		],
		options: [
			{
				name: "dry-run",
				type: "boolean",
				required: false,
				description: "Show the package manager command without running it",
				default: false,
			},
		],
	},
] satisfies CommandMeta[];
