import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf d1 import",
	name: "import",
	fullPath: ["d1", "import"],
	category: "action",
	description: "Import an SQL file into D1",
	usage:
		"cf d1 import <database-id> --file <file> [--local [--persist-to <dir>]] [--force]",
	arguments: [
		{
			name: "database-id",
			position: 0,
			type: "string",
			required: true,
			description: "D1 database ID",
		},
	],
	options: [
		{
			name: "file",
			type: "string",
			required: true,
			description: "A .sql file to ingest",
		},
		{
			name: "force",
			alias: "f",
			type: "boolean",
			required: false,
			default: false,
			description: "Skip confirmation (useful in scripts and CI)",
		},
		{
			name: "dry-run",
			type: "boolean",
			required: false,
			default: false,
			description: "Show what would happen without executing",
		},
	],
} satisfies LeafCommandMeta;
