import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf workers types",
	name: "types",
	fullPath: ["workers", "types"],
	category: "action",
	description:
		"Generate TypeScript declarations for a Worker defined in cloudflare.config.ts.",
	usage:
		"cf workers types [--config <path>] [--output <path>] [--include-runtime <boolean>]",
	arguments: [],
	options: [
		{
			name: "config",
			alias: "c",
			type: "string",
			required: false,
			description: "Path to the Cloudflare configuration file",
		},
		{
			name: "output",
			alias: "o",
			type: "string",
			required: false,
			description:
				"Output file path for generated types (default: .cloudflare/types/index.d.ts next to the config file)",
		},
		{
			name: "include-runtime",
			type: "boolean",
			required: false,
			description: "Include Cloudflare Workers runtime types",
			default: true,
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
