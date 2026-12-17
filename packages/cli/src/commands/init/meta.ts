import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf init",
		name: "init",
		fullPath: ["init"],
		category: "create",
		description: "Create a new Cloudflare project or set up an existing one",
		usage: "cf init [directory] [options]",
		arguments: [
			{
				name: "directory",
				position: 0,
				type: "string",
				required: false,
				description:
					"Directory to initialize; created when missing. Use . for the current directory. If omitted, defaults to the Worker name with --from-worker; otherwise prompts.",
			},
		],
		options: [
			{
				name: "from-worker",
				type: "string",
				required: false,
				description: "Download an existing Worker by name without deploying",
			},
			{
				name: "install",
				type: "boolean",
				required: false,
				description:
					"Install dependencies after creating a new project (use --no-install to skip)",
				default: true,
			},
			{
				name: "package-manager",
				type: "string",
				required: false,
				description:
					"Package manager for a new project (prompts when interactive)",
				enum: ["npm", "pnpm", "yarn", "bun"],
			},
			{
				name: "dry-run",
				type: "boolean",
				required: false,
				description:
					"Parse arguments and show the command without executing it",
				default: false,
			},
		],
	},
] satisfies CommandMeta[];
