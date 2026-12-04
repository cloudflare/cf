import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf d1 import",
	name: "import",
	fullPath: ["d1", "import"],
	category: "action",
	description:
		"Import a SQL dump into D1. Use --local to import into local development state. Remote imports accept up to 5 GiB minus 5 MiB and make the database unavailable during ingestion.",
	usage:
		"cf d1 import <database-id> --file <file> [--local [--persist-to <dir>]] [--force]",
	arguments: [
		{
			name: "database-id",
			position: 0,
			type: "string",
			required: true,
			description: "D1 database ID (UUID)",
		},
	],
	options: [
		{
			name: "file",
			type: "string",
			required: true,
			description: "Path to the SQL file to import",
		},
		{
			name: "force",
			alias: "f",
			type: "boolean",
			required: false,
			default: false,
			description: "Skip confirmation for the remote operation",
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
