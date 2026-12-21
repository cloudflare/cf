import { WorkflowExportSchema } from "@cloudflare/config";
import { getWorkerEventTriggers } from "../../lib/api-operations.js";
import type { Client, Operation } from "#api";
import type {
	DurableObjectCreatedExportOptions,
	WorkerEntrypointExportOptions,
	WorkflowExportOptions,
} from "../../config.js";
import type { WorkerMetadataBinding } from "@cloudflare/workers-utils";
import listNamespaces from "#operations/durable-objects/namespaces/list.js";
import listWorkflows from "#operations/workflows/list.js";
import listWorkflowVersions from "#operations/workflows/versions/list.js";

type Storage = DurableObjectCreatedExportOptions["storage"];
type WorkflowBinding = Extract<WorkerMetadataBinding, { type: "workflow" }>;
type ServiceBinding = Extract<WorkerMetadataBinding, { type: "service" }>;
export type DownloadedBinding =
	| Exclude<WorkerMetadataBinding, ServiceBinding>
	| (ServiceBinding & { props?: Record<string, unknown> });

export type DeployedBinding =
	| Exclude<DownloadedBinding, WorkflowBinding>
	| (Omit<WorkflowBinding, "class_name"> & { class_name?: string });

export type DownloadedExport =
	| { type: "worker"; options: WorkerEntrypointExportOptions }
	| { type: "durableObject"; options: DurableObjectCreatedExportOptions }
	| { type: "workflow"; options: WorkflowExportOptions };

export type DeployedExport =
	| {
			type: "worker";
			state?: string;
			cache?: WorkerEntrypointExportOptions["cache"];
	  }
	| {
			type: "durable-object";
			state?: string;
			storage?: Storage;
			container?: unknown;
	  };

type DurableObjectNamespace = {
	id: string;
	class: string;
	script: string;
	use_sqlite?: boolean;
	preview?: unknown;
	dispatch_namespace?: string;
};

type DeployedWorkflow = {
	name: string;
	script_name: string;
	class_name: string;
	script_deleted?: boolean;
	schedules?: { cron: string }[];
	jurisdiction?: string | null;
};

type WorkflowVersion = {
	class_name: string;
	created_on: string;
	limits?: WorkflowExportOptions["limits"];
	concurrency?: WorkflowExportOptions["concurrency"];
	default_retention?: { success_retention?: number; error_retention?: number };
};

type WorkflowEventTrigger = {
	type: string;
	filter?: Record<string, unknown>;
	targets: { type: string; script_name: string; workflow_name: string }[];
};

async function* listPages<Result>(
	client: Client,
	operation: Operation,
	request: Record<string, unknown>,
	pageSize: number
): AsyncGenerator<Result> {
	for (let page = 1; ; page++) {
		const response = (await client.send(operation, {
			...request,
			page,
			per_page: pageSize,
		})) as
			| Result[]
			| {
					result: Result[];
					result_info?: {
						total_pages?: number;
						total_count?: number;
						per_page?: number;
					};
			  };
		const results = Array.isArray(response) ? response : response.result;
		const info = Array.isArray(response) ? undefined : response.result_info;
		yield* results;
		const size = info?.per_page || pageSize;
		const count = info?.total_count;
		const totalPages =
			info?.total_pages ??
			(count === undefined ? undefined : Math.ceil(count / size));
		if (
			!results.length ||
			(totalPages === undefined ? results.length < size : page >= totalPages)
		) {
			return;
		}
	}
}

function addExport(
	exports: Map<string, DownloadedExport>,
	name: string,
	definition: DownloadedExport
) {
	if (exports.has(name)) {
		throw new Error(
			`Cannot download multiple definitions for Worker export ${JSON.stringify(name)}.`
		);
	}
	exports.set(name, definition);
}

export async function downloadWorkerExports(
	client: Client,
	account: string,
	worker: string,
	environment: string | undefined,
	bindings: DeployedBinding[],
	deployedExports: Record<string, DeployedExport> | undefined
) {
	const exports = new Map<string, DownloadedExport>();
	for (const [name, entry] of Object.entries(deployedExports ?? {})) {
		if (
			entry.type === "durable-object" &&
			entry.container !== undefined &&
			entry.container !== null
		) {
			throw new Error(
				"cf init --from-worker cannot preserve container-backed Durable Objects."
			);
		}
		if (
			entry.type === "worker" &&
			(entry.state === undefined || entry.state === "created")
		) {
			addExport(exports, name, {
				type: "worker",
				options: { cache: entry.cache },
			});
		} else if (
			entry.type === "durable-object" &&
			(entry.state === undefined || entry.state === "created") &&
			(entry.storage === "sqlite" || entry.storage === "legacy-kv")
		) {
			addExport(exports, name, {
				type: "durableObject",
				options: { storage: entry.storage },
			});
		} else {
			throw new Error(
				`Cannot safely download Worker export ${JSON.stringify(name)}.`
			);
		}
	}
	const localBindings = bindings.filter(
		(
			binding
		): binding is Extract<
			WorkerMetadataBinding,
			{ type: "durable_object_namespace" }
		> =>
			binding.type === "durable_object_namespace" &&
			(!binding.script_name || binding.script_name === worker) &&
			(!binding.environment || binding.environment === environment)
	);
	const request = { account_id: account };
	const declarativeDurableObjects = new Set(
		[...exports].flatMap(([name, entry]) =>
			entry.type === "durableObject" ? [name] : []
		)
	);
	const legacyBoundClasses = new Set(
		localBindings
			.map((binding) => binding.class_name)
			.filter((name) => !declarativeDurableObjects.has(name))
	);
	if (!declarativeDurableObjects.size || legacyBoundClasses.size) {
		for await (const namespace of listPages<DurableObjectNamespace>(
			client,
			listNamespaces,
			request,
			1000
		)) {
			if (
				namespace.script !== worker ||
				namespace.preview !== undefined ||
				namespace.dispatch_namespace !== undefined
			) {
				continue;
			}
			const name = namespace.class;
			if (declarativeDurableObjects.size && !legacyBoundClasses.has(name)) {
				continue;
			}
			if (
				!name ||
				typeof namespace.use_sqlite !== "boolean" ||
				localBindings.some(
					(binding) =>
						binding.class_name === name &&
						binding.namespace_id &&
						binding.namespace_id !== namespace.id
				)
			) {
				throw new Error(
					`Could not determine the deployed namespace or storage backend of Durable Object ${JSON.stringify(name)}.`
				);
			}
			addExport(exports, name, {
				type: "durableObject",
				options: { storage: namespace.use_sqlite ? "sqlite" : "legacy-kv" },
			});
		}
	}
	for (const binding of localBindings) {
		if (exports.get(binding.class_name)?.type !== "durableObject") {
			throw new Error(
				`Could not determine the storage backend of Durable Object ${JSON.stringify(binding.class_name)}.`
			);
		}
	}

	const workflows = new Map<string, DeployedWorkflow>();
	const workflowBindings = bindings.filter(
		(binding) => binding.type === "workflow"
	);
	const referencedWorkflows = new Set(
		workflowBindings.map((binding) => binding.workflow_name)
	);
	for await (const workflow of listPages<DeployedWorkflow>(
		client,
		listWorkflows,
		request,
		100
	)) {
		if (
			!workflow.script_deleted &&
			(workflow.script_name === worker ||
				referencedWorkflows.has(workflow.name))
		) {
			workflows.set(workflow.name, workflow);
		}
	}
	const resolvedBindings = bindings.map((binding): DownloadedBinding => {
		if (binding.type !== "workflow") {
			return binding;
		}
		const workflow = workflows.get(binding.workflow_name);
		if (
			!workflow ||
			(binding.script_name && binding.script_name !== workflow.script_name) ||
			(binding.class_name && binding.class_name !== workflow.class_name)
		) {
			throw new Error(
				`Could not verify the target of Workflow binding ${JSON.stringify(binding.name)}.`
			);
		}
		return {
			...binding,
			script_name: workflow.script_name,
			class_name: workflow.class_name,
		};
	});
	const ownedWorkflows = [...workflows.values()].filter(
		(workflow) => workflow.script_name === worker
	);
	if (ownedWorkflows.length) {
		const { triggers } = (await client.send(getWorkerEventTriggers, {
			...request,
			script_name: worker,
		})) as { triggers: WorkflowEventTrigger[] };
		const eventsByWorkflow = new Map<string, unknown[]>();
		for (const trigger of triggers) {
			const { namespace, repo_name: repoName, ...rest } = trigger.filter ?? {};
			for (const target of trigger.targets) {
				if (
					target.type !== "workflow" ||
					target.script_name !== worker ||
					workflows.get(target.workflow_name)?.script_name !== worker ||
					Object.keys(rest).length
				) {
					throw new Error(
						`Cannot preserve event trigger ${JSON.stringify(trigger.type)} for Worker ${JSON.stringify(worker)}.`
					);
				}
				const events = eventsByWorkflow.get(target.workflow_name) ?? [];
				events.push({
					type: trigger.type,
					filter: trigger.filter && { namespace, repoName },
				});
				eventsByWorkflow.set(target.workflow_name, events);
			}
		}
		for (const workflow of ownedWorkflows) {
			let latest: WorkflowVersion | undefined;
			let latestTime = -Infinity;
			let ambiguous = false;
			for await (const version of listPages<WorkflowVersion>(
				client,
				listWorkflowVersions,
				{
					...request,
					workflow_name: workflow.name,
				},
				100
			)) {
				const time = Date.parse(version.created_on);
				if (!Number.isFinite(time)) {
					throw new Error(
						`Invalid deployed version timestamp for Workflow ${JSON.stringify(workflow.name)}.`
					);
				}
				if (time > latestTime) {
					latest = version;
					latestTime = time;
					ambiguous = false;
				} else if (time === latestTime) {
					ambiguous = true;
				}
			}
			if (!latest || ambiguous || latest.class_name !== workflow.class_name) {
				throw new Error(
					`Could not identify the current version of Workflow ${JSON.stringify(workflow.name)}.`
				);
			}
			const retention = latest.default_retention;
			const definition = WorkflowExportSchema.safeParse({
				type: "workflow",
				name: workflow.name,
				schedules: workflow.schedules?.length
					? workflow.schedules.map(({ cron }) => cron)
					: undefined,
				jurisdiction: workflow.jurisdiction ?? undefined,
				limits: latest.limits,
				concurrency: latest.concurrency,
				defaultRetention: retention && {
					successRetention: retention.success_retention,
					errorRetention: retention.error_retention,
				},
				events: eventsByWorkflow.get(workflow.name),
			});
			if (!definition.success) {
				const fields = definition.error.issues
					.map((issue) => issue.path.join("."))
					.join(", ");
				throw new Error(
					`Cannot preserve Workflow ${JSON.stringify(workflow.name)} settings: ${fields}.`
				);
			}
			const { type: _type, ...options } = definition.data;
			addExport(exports, workflow.class_name, { type: "workflow", options });
		}
	}
	return { exports, bindings: resolvedBindings };
}
