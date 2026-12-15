import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
	createCommandClient,
	getAccountId,
	requestApi,
} from "../../lib/auth.js";
import { withCloudflareDotEnv } from "../../lib/dotenv.js";
import { CLOUDFLARE_CONFIG_FILENAME } from "../../lib/project-settings.js";
import { fetchRawResponse } from "../../lib/raw-fetch.js";
import { log } from "../../lib/ui/log.js";
import {
	isLocalDurableObject,
	renderDashboardConfig,
} from "./dashboard-config.js";
import { writeWorkerFiles } from "./template.js";
import type { Client } from "#api";
import type {
	DashboardDomain,
	DashboardRoute,
	DashboardSubdomain,
} from "./dashboard-config.js";
import type {
	ServiceMetadataRes,
	WorkerMetadataBinding,
} from "@cloudflare/workers-utils";
import { path } from "#api";
import listNamespaces from "#operations/durable-objects/namespaces/list.js";

type DurableObjectNamespace = {
	id?: string;
	class?: string;
	script?: string;
	use_sqlite?: boolean;
	preview?: unknown;
	dispatch_namespace?: string;
};

async function downloadDurableObjectStorage(
	client: Client,
	account: string,
	worker: string,
	environment: string,
	bindings: WorkerMetadataBinding[]
) {
	const localBindings = bindings.flatMap((binding) =>
		isLocalDurableObject(binding, worker, environment) ? [binding] : []
	);
	const storage = new Map<string, "sqlite" | "legacy-kv">();
	if (localBindings.length === 0) {
		return storage;
	}
	const perPage = 1000;
	for (let page = 1; ; page++) {
		const response = (await client.send(listNamespaces, {
			account_id: account,
			page,
			per_page: perPage,
		})) as
			| DurableObjectNamespace[]
			| {
					result: DurableObjectNamespace[];
					result_info?: {
						total_pages?: number;
						total_count?: number;
						per_page?: number;
					};
			  };
		const namespaces = Array.isArray(response) ? response : response.result;
		for (const namespace of namespaces) {
			if (
				namespace.class &&
				namespace.script === worker &&
				namespace.preview === undefined &&
				namespace.dispatch_namespace === undefined &&
				typeof namespace.use_sqlite === "boolean" &&
				localBindings.some(
					(binding) =>
						binding.class_name === namespace.class &&
						(!binding.namespace_id || binding.namespace_id === namespace.id)
				)
			) {
				storage.set(
					namespace.class,
					namespace.use_sqlite ? "sqlite" : "legacy-kv"
				);
			}
		}
		const info = Array.isArray(response) ? undefined : response.result_info;
		const totalPages =
			info?.total_pages ??
			Math.ceil((info?.total_count ?? 0) / (info?.per_page || perPage));
		if (
			localBindings.every((binding) => storage.has(binding.class_name)) ||
			page >= totalPages
		) {
			return storage;
		}
	}
}

async function downloadReferencedDefaultEnvironments(
	client: Client,
	account: string,
	worker: string,
	environment: string,
	bindings: WorkerMetadataBinding[],
	script: NonNullable<ServiceMetadataRes["default_environment"]["script"]>
): Promise<Map<string, string>> {
	const targets = new Set<string>();
	const addTarget = (service: string, targetEnvironment?: string) => {
		if (targetEnvironment && service !== worker) {
			targets.add(service);
		}
	};
	for (const binding of bindings) {
		if (binding.type === "service" && !binding.cross_account_grant) {
			addTarget(binding.service, binding.environment);
		} else if (binding.type === "durable_object_namespace") {
			addTarget(binding.script_name ?? worker, binding.environment);
		} else if (binding.type === "dispatch_namespace" && binding.outbound) {
			addTarget(
				binding.outbound.worker.service,
				binding.outbound.worker.environment
			);
		}
	}
	for (const consumer of script.tail_consumers ?? []) {
		addTarget(consumer.service, consumer.environment);
	}
	const defaults = new Map([[worker, environment]]);
	for (const service of targets) {
		const metadata = await requestApi<ServiceMetadataRes>(
			client,
			"GET",
			path`/accounts/${account}/workers/services/${service}`
		);
		if (metadata.default_environment?.environment) {
			defaults.set(service, metadata.default_environment.environment);
		}
	}
	return defaults;
}

async function downloadDashboardDomains(
	client: Client,
	account: string,
	worker: string,
	environment: string
): Promise<DashboardDomain[]> {
	const domains = new Map<string, DashboardDomain>();
	const endpoint = path`/accounts/${account}/workers/domains/records`;
	for (let page = 0; ; page++) {
		const results = await requestApi<DashboardDomain[]>(
			client,
			"GET",
			endpoint,
			{
				query: { page, per_page: 5, service: worker, environment },
			}
		);
		if (results.length === 0) {
			return [...domains.values()];
		}
		const previousCount = domains.size;
		for (const domain of results) {
			domains.set(domain.hostname, domain);
		}
		if (domains.size === previousCount) {
			throw new Error(
				`Could not paginate custom domains for Worker ${worker}.`
			);
		}
	}
}

async function downloadDashboardWorker(worker: string) {
	const client = await createCommandClient({});
	const account = await getAccountId();
	const servicePath = path`/accounts/${account}/workers/services/${worker}`;
	const service = await requestApi<ServiceMetadataRes>(
		client,
		"GET",
		servicePath
	);
	const environment = service.default_environment?.environment;
	// URL parsing normalizes dot segments even after they pass through the path helper.
	assert(
		environment && environment !== "." && environment !== "..",
		`Worker ${worker} has no valid default environment to import.`
	);

	const envPath = `${servicePath}${path`/environments/${environment}`}`;
	const [bindings, routes, domains, subdomain, metadata, schedules] =
		await Promise.all([
			requestApi<WorkerMetadataBinding[]>(client, "GET", `${envPath}/bindings`),
			requestApi<DashboardRoute[]>(client, "GET", `${envPath}/routes`, {
				query: { show_zonename: true },
			}),
			downloadDashboardDomains(client, account, worker, environment),
			requestApi<DashboardSubdomain>(client, "GET", `${envPath}/subdomain`),
			requestApi<ServiceMetadataRes["default_environment"]>(
				client,
				"GET",
				envPath
			),
			requestApi<{ schedules: { cron: string }[] }>(
				client,
				"GET",
				path`/accounts/${account}/workers/scripts/${worker}/schedules`
			),
		]);
	const { script } = metadata;
	if (bindings.some((binding) => binding.type === "assets")) {
		throw new Error(
			"cf init --from-dash does not support Workers with static assets."
		);
	}
	if (!script) {
		throw new Error(
			`Worker ${worker} has no uploaded script. Deploy the Worker before importing it.`
		);
	}
	const [storage, environments] = await Promise.all([
		downloadDurableObjectStorage(
			client,
			account,
			worker,
			environment,
			bindings
		),
		downloadReferencedDefaultEnvironments(
			client,
			account,
			worker,
			environment,
			bindings,
			script
		),
	]);
	const response = await fetchRawResponse(`${envPath}/content/v2`);
	const { entrypoint, modules } = await readWorkerModules(response);
	const config = renderDashboardConfig({
		worker,
		entrypoint: `./src/${entrypoint}`,
		script,
		bindings,
		routes,
		domains,
		subdomain,
		crons: schedules.schedules.map(({ cron }) => cron),
		storage,
		environments,
	});
	return { config, modules };
}

async function readWorkerModules(response: Response) {
	if (!response.headers.get("content-type")?.startsWith("multipart/")) {
		return {
			entrypoint: "index.js",
			modules: new Map([["index.js", await response.blob()]]),
		};
	}

	const form = await response.formData();
	const entrypoint = safeModuleName(
		response.headers.get("cf-entrypoint") ?? "src/index.js"
	);
	const modules = new Map<string, Blob>();
	for (const [field, contents] of form) {
		const name = safeModuleName(
			typeof contents === "string" ? field : contents.name
		);
		if (modules.has(name)) {
			throw new Error(
				`Worker content contains duplicate module ${JSON.stringify(name)}.`
			);
		}
		modules.set(
			name,
			typeof contents === "string" ? new Blob([contents]) : contents
		);
	}
	if (!modules.has(entrypoint)) {
		throw new Error(
			`Worker content is missing its entrypoint ${JSON.stringify(entrypoint)}.`
		);
	}
	return { entrypoint, modules };
}

function safeModuleName(name: string): string {
	const normalized = name.replace(/^\.\//, "");
	const parts = normalized.split("/");
	if (
		parts.some(
			(part) =>
				!part ||
				/[<>:"\\|?*]/.test(part) ||
				Array.from(part).some((character) => character.charCodeAt(0) < 32) ||
				/[. ]$/.test(part) ||
				/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part)
		)
	) {
		throw new Error(
			`Worker content contains an unsafe module path ${JSON.stringify(name)}.`
		);
	}
	return normalized;
}

export async function importDashboardWorker(
	worker: string,
	target: string,
	template: Record<string, string>,
	mode: string | undefined
): Promise<void> {
	log.info("Downloading Worker source and configuration");
	const { config, modules } = await withCloudflareDotEnv({ mode }, () =>
		downloadDashboardWorker(worker)
	);
	const project = await mkdtemp(join(tmpdir(), "cf-init-from-dash-"));
	try {
		for (const [name, contents] of modules) {
			const destination = join(project, "src", name);
			await mkdir(dirname(destination), { recursive: true });
			await writeFile(destination, Buffer.from(await contents.arrayBuffer()), {
				flag: "wx",
			});
		}
		const {
			[CLOUDFLARE_CONFIG_FILENAME]: _config,
			"src/index.ts": _entrypoint,
			...files
		} = template;
		await writeWorkerFiles(project, {
			...files,
			[CLOUDFLARE_CONFIG_FILENAME]: config,
		});
		await mkdir(target, { recursive: true });
		for (const entry of await readdir(project)) {
			await cp(join(project, entry), join(target, entry), {
				recursive: true,
				force: false,
				errorOnExist: true,
			});
		}
	} finally {
		await rm(project, { recursive: true, force: true });
	}
}
