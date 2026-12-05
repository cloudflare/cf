import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf d1 export",
	name: "export",
	fullPath: ["d1", "export"],
	category: "read",
	description:
		"Export D1 table schema and data to a SQL file. Use --local to export local development state. A remote database is unavailable while D1 prepares the export.",
	usage:
		"cf d1 export <database-id> --output <file> [--local [--persist-to <dir>]] [--table <name>] [--no-data | --no-schema] [--force]",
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
			name: "output",
			type: "string",
			required: true,
			description: "Path to write the exported SQL file",
		},
		{
			name: "table",
			type: "string",
			required: false,
			array: true,
			description: "Table to export (repeat for multiple tables)",
		},
		{
			name: "no-data",
			type: "boolean",
			required: false,
			description: "Export only the schema",
		},
		{
			name: "no-schema",
			type: "boolean",
			required: false,
			description: "Export only the data",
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
