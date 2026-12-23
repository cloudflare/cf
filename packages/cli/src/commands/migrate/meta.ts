import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf migrate",
		name: "migrate",
		fullPath: ["migrate"],
		category: "action",
		description: "Migrate a Wrangler project to cf",
		usage: "cf migrate [options]",
		arguments: [],
		options: [
			{
				name: "wrangler-config",
				type: "string",
				required: false,
				description:
					"Path to the Wrangler configuration file to migrate (defaults to the wrangler.json, wrangler.jsonc or wrangler.toml in the current directory)",
			},
			{
				name: "dry-run",
				type: "boolean",
				required: false,
				description: "Show the files that would change without writing them",
				default: false,
			},
			{
				name: "force",
				type: "boolean",
				required: false,
				description: "Skip setup's questions and use the detected settings",
				default: false,
			},
		],
	},
] satisfies CommandMeta[];
