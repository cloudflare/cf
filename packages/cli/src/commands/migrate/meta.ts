import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf migrate",
		name: "migrate",
		fullPath: ["migrate"],
		category: "action",
		description: "Migrate an existing project to cf",
		usage: "cf migrate [path] [options]",
		arguments: [
			{
				name: "path",
				position: 0,
				type: "string",
				required: false,
				description: "Path to a Wrangler configuration file",
			},
		],
		options: [
			{
				name: "bundler",
				type: "string",
				required: false,
				description:
					"Fallback bundler, used when project setup doesn't require one (defaults to vite when @cloudflare/vite-plugin is declared, otherwise wrangler)",
				enum: ["vite", "wrangler"],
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
				description:
					"No longer needed: cf migrate names uncommitted Git changes instead of stopping",
				default: false,
			},
			{
				name: "install",
				type: "boolean",
				required: false,
				description:
					"Install the packages the migrated project needs and run project setup (use --no-install to skip both)",
				default: true,
			},
		],
	},
] satisfies CommandMeta[];
