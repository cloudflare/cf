import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf auth login",
		name: "login",
		fullPath: ["auth", "login"],
		category: "action",
		description: "Authenticate with Cloudflare",
		usage: "cf auth login [options]",
		arguments: [],
		options: [
			{
				name: "force",
				type: "boolean",
				required: false,
				description: "Force re-authentication even if already logged in",
				default: false,
			},
			{
				name: "browser",
				type: "boolean",
				required: false,
				description:
					"Open the authorization link in a browser (use --no-browser to print it instead)",
				default: true,
			},
			{
				name: "device",
				type: "boolean",
				required: false,
				description:
					"Use OAuth device authorization (use --no-device for the localhost callback flow)",
				default: true,
			},
			{
				name: "scopes",
				type: "string",
				required: false,
				description: "The set of OAuth scopes to request",
			},
			{
				name: "use-keyring",
				type: "boolean",
				required: false,
				description:
					"Encrypt OAuth credentials using the OS keychain (default when available; persisted across invocations; use --no-use-keyring to disable)",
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
	{
		command: "cf auth logout",
		name: "logout",
		fullPath: ["auth", "logout"],
		category: "action",
		description: "Log out and remove stored credentials",
		usage: "cf auth logout",
		arguments: [],
		options: [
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
	{
		command: "cf auth whoami",
		name: "whoami",
		fullPath: ["auth", "whoami"],
		category: "read",
		description: "Show current user and authentication status",
		usage: "cf auth whoami [options]",
		arguments: [],
		options: [
			{
				name: "json",
				type: "boolean",
				required: false,
				description:
					"Show full JSON (default for CI, non-interactive runs and agents; use --no-json for a summary)",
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
	{
		command: "cf auth scopes",
		name: "scopes",
		fullPath: ["auth", "scopes"],
		category: "read",
		description: "Show granted or available OAuth scopes",
		usage: "cf auth scopes [product] [options]",
		arguments: [
			{
				name: "product",
				position: 0,
				type: "string",
				required: false,
				description:
					"Show scopes in product areas matching this name, such as dns or developer",
			},
		],
		options: [
			{
				name: "all",
				type: "boolean",
				required: false,
				description: "Show every granted permission, grouped by product",
				default: false,
			},
			{
				name: "available",
				type: "boolean",
				required: false,
				description:
					"List the OAuth scopes cf can request and whether the current login grants each one",
				default: false,
			},
			{
				name: "filter",
				type: "string",
				required: false,
				description: "Show scopes whose ID contains this term",
			},
			{
				name: "json",
				type: "boolean",
				required: false,
				description:
					"With --available, show JSON (default for CI, non-interactive runs and agents; use --no-json for a table)",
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
	{
		command: "cf auth create",
		name: "create",
		fullPath: ["auth", "create"],
		category: "create",
		description: "Create or re-authenticate a named auth profile",
		usage: "cf auth create <name> [options]",
		arguments: [
			{
				name: "name",
				position: 0,
				type: "string",
				required: true,
				description: "Name for the auth profile",
			},
		],
		options: [
			{
				name: "browser",
				type: "boolean",
				required: false,
				description:
					"Open the authorization link in a browser (use --no-browser to print it instead)",
				default: true,
			},
			{
				name: "device",
				type: "boolean",
				required: false,
				description:
					"Use OAuth device authorization (use --no-device for the localhost callback flow)",
				default: true,
			},
			{
				name: "scopes",
				type: "string",
				required: false,
				description: "The set of OAuth scopes to request",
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
	{
		command: "cf auth delete",
		name: "delete",
		fullPath: ["auth", "delete"],
		category: "delete",
		description: "Delete a named auth profile",
		usage: "cf auth delete <name>",
		arguments: [
			{
				name: "name",
				position: 0,
				type: "string",
				required: true,
				description: "Name of the auth profile to delete",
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
		],
	},
	{
		command: "cf auth activate",
		name: "activate",
		fullPath: ["auth", "activate"],
		category: "action",
		description: "Bind a named auth profile to a directory",
		usage: "cf auth activate <name> [dir]",
		arguments: [
			{
				name: "name",
				position: 0,
				type: "string",
				required: true,
				description: "Name of the auth profile to activate",
			},
			{
				name: "dir",
				position: 1,
				type: "string",
				required: false,
				description:
					"Directory to bind the profile to (defaults to current directory)",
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
		],
	},
	{
		command: "cf auth deactivate",
		name: "deactivate",
		fullPath: ["auth", "deactivate"],
		category: "action",
		description: "Remove the auth profile binding from a directory",
		usage: "cf auth deactivate [dir]",
		arguments: [
			{
				name: "dir",
				position: 0,
				type: "string",
				required: false,
				description:
					"Directory to unbind (defaults to current directory). Must be the exact directory the profile was bound to.",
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
		],
	},
	{
		command: "cf auth list",
		name: "list",
		fullPath: ["auth", "list"],
		category: "read",
		description: "List all auth profiles",
		usage: "cf auth list",
		arguments: [],
		options: [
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
