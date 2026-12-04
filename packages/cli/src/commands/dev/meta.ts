import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf dev",
		name: "dev",
		fullPath: ["dev"],
		category: "action",
		description: "Run the project's Cloudflare dev server",
		usage: "cf dev [implArgs..]",
		arguments: [
			{
				name: "implArgs",
				position: 0,
				type: "string",
				required: false,
				description: "Arguments forwarded to the selected development server",
			},
		],
		options: [
			{
				name: "dry-run",
				type: "boolean",
				required: false,
				description:
					"Parse arguments and show the command without executing it",
				default: false,
			},
			{
				name: "usage",
				type: "boolean",
				required: false,
				description:
					"Experimental: count what your Workers do locally: requests, binding calls, rows and keys",
				default: false,
			},
			{
				name: "usage-report",
				type: "string",
				required: false,
				description:
					"Experimental: write the usage as JSON to this path when the dev server stops",
			},
		],
	},
] satisfies CommandMeta[];
