import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf d1 export",
	name: "export",
	fullPath: ["d1", "export"],
	category: "read",
	description: "Export the contents or schema of your database as a .sql file",
	usage:
		"cf d1 export <database-id> --output <file> [--local [--persist-to <dir>]] [--table <name>] [--no-data | --no-schema] [--force]",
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
