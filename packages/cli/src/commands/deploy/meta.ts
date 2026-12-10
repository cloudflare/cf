import {
	durableObjectsCodeUpdateMaxDelayDescription,
	durableObjectsCodeUpdateModeDescription,
	durableObjectsCodeUpdateModes,
} from "./durable-objects-code-update.js";
import { forceDescription } from "./force-description.js";
import { secretsFileDescription } from "./secrets-file-description.js";
import type { CommandMeta } from "../../lib/command-meta.js";

export default [
	{
		command: "cf deploy",
		name: "deploy",
		fullPath: ["deploy"],
		category: "action",
		description:
			"Deploy a Worker, static site, or full-stack application to Cloudflare",
		usage: "cf deploy [directory] [options]",
		search: {
			keywords: [
				"pages",
				"project",
				"website",
				"static",
				"site",
				"assets",
				"frontend",
				"full-stack",
				"secrets file",
			],
		},
		arguments: [
			{
				name: "directory",
				position: 0,
				type: "string",
				required: false,
				description:
					"Directory containing prebuilt static assets. Use only for assets-only projects; projects with server-side code require a delegated build.",
			},
		],
		options: [
			{
				name: "prebuilt",
				type: "boolean",
				required: false,
				description:
					"Deploy existing Build Output Specification files without building",
				default: false,
			},
			{
				name: "tag",
				type: "string",
				required: false,
				description: "A tag to associate with this Worker Version",
			},
			{
				name: "message",
				type: "string",
				required: false,
				description: "A message to associate with this Worker Version",
			},
			{
				name: "secrets-file",
				type: "string",
				required: false,
				description: secretsFileDescription,
			},
			{
				name: "dry-run",
				type: "boolean",
				required: false,
				description:
					"Build a project and run checks without actually uploading the Worker",
				default: false,
			},
			{
				name: "worker",
				type: "string",
				required: false,
				description:
					"Name of the Worker in the Build Output to use (defaults to the default Worker)",
			},
			{
				name: "provision",
				type: "boolean",
				required: false,
				description:
					"Automatically provision resources for bindings that need them",
				default: true,
			},
			{
				name: "force",
				alias: "f",
				type: "boolean",
				required: false,
				description: forceDescription,
				default: false,
			},
			{
				name: "dispatch-namespace",
				type: "string",
				required: false,
				description:
					"Name of a dispatch namespace to deploy the Worker to (Workers for Platforms)",
			},
			{
				name: "containers-rollout",
				type: "string",
				required: false,
				description:
					"Rollout strategy for Container changes. Immediate rolls out to all instances in one step; none leaves deployed Containers unchanged.",
				enum: ["immediate", "gradual", "none"],
			},
			{
				name: "durable-objects-code-update-mode",
				type: "string",
				required: false,
				description: durableObjectsCodeUpdateModeDescription,
				enum: [...durableObjectsCodeUpdateModes],
			},
			{
				name: "durable-objects-code-update-max-delay",
				type: "number",
				required: false,
				description: durableObjectsCodeUpdateMaxDelayDescription,
			},
		],
	},
] satisfies CommandMeta[];
