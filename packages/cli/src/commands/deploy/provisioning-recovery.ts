import { quoteShellArgs } from "@cloudflare/cli-shared-helpers/command";
import type { ProvisioningRecovery } from "@cloudflare/deploy-helpers";

export const provisioningRecovery: ProvisioningRecovery = {
	kv_namespace: {
		inspectCommand: () => "cf kv namespaces list",
		setting: "id",
		createCommand: "cf kv namespaces create --title <new-title>",
	},
	d1: {
		inspectCommand: (name) => `cf d1 list --name ${quoteShellArgs([name])}`,
		setting: "name",
	},
	r2_bucket: {
		inspectCommand: (name, jurisdiction) =>
			quoteShellArgs([
				"cf",
				"r2",
				"buckets",
				"get",
				name,
				...(jurisdiction ? ["--cf-r2-jurisdiction", jurisdiction] : []),
			]),
		setting: "name",
	},
	ai_search_namespace: {
		inspectCommand: (name) =>
			`cf ai-search namespace get ${quoteShellArgs([name])}`,
		setting: "namespace",
	},
	agent_memory: {
		inspectCommand: (name) =>
			`cf agent-memory get-namespace ${quoteShellArgs([name])}`,
		setting: "namespace",
	},
	queue: {
		inspectCommand: () => "cf queues list",
		setting: "name",
	},
	dispatch_namespace: {
		inspectCommand: (name) =>
			`cf workers-for-platforms dispatch-namespaces get ${quoteShellArgs([name])}`,
		setting: "namespace",
	},
};
