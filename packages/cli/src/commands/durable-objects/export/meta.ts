import type { LeafCommandMeta } from "../../../lib/command-meta.js";

export default {
	command: "cf durable-objects export",
	name: "export",
	fullPath: ["durable-objects", "export"],
	category: "read",
	description:
		"Download a SQLite-backed Durable Object's database as a single SQLite file. The object is not woken; the file reflects its last write to durable storage. Name the object as your code does: the Worker, the class, and the name passed to getByName(). Use --id for objects created with newUniqueId().",
	usage:
		"cf durable-objects export --worker <worker> --class <class> (--name <name> [--jurisdiction <j>] | --id <id>) [--output <file>]\n" +
		"cf durable-objects export --namespace-id <namespace-id> (--name <name> [--jurisdiction <j>] | --id <id>) [--output <file>]",
	arguments: [],
	options: [
		{
			name: "worker",
			type: "string",
			required: false,
			description:
				"The Worker that defines the Durable Object class. Required without --namespace-id.",
		},
		{
			name: "class",
			type: "string",
			required: false,
			description: "The Durable Object class. Required without --namespace-id.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description:
				"The name the object was created with. Required without --id.",
		},
		{
			name: "id",
			type: "string",
			required: false,
			description: "The object's 64-character hex ID, instead of its name.",
		},
		{
			name: "jurisdiction",
			type: "string",
			required: false,
			description:
				"The jurisdiction of an object selected by name: eu, fedramp, us or none (default).",
		},
		{
			name: "namespace-id",
			type: "string",
			required: false,
			description:
				"The namespace ID, instead of the Worker and class, when they are ambiguous.",
		},
		{
			name: "output",
			type: "string",
			required: false,
			description:
				"File to write. Defaults to <name or id>.sqlite in the current directory.",
		},
		{
			name: "dry-run",
			type: "boolean",
			required: false,
			description: "Validate and show what would happen without executing",
			default: false,
		},
	],
} satisfies LeafCommandMeta;
