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
import { log } from "../../lib/ui/log.js";
import { renderDownloadedConfig } from "./downloaded-config.js";
import { downloadWorkerExports } from "./downloaded-exports.js";
import { writeWorkerFiles } from "./template.js";
import type { Client } from "#api";
import type {
	DeployedDomain,
	DeployedPlacement,
	DeployedRoute,
	DeployedSubdomain,
} from "./downloaded-config.js";
import type { DeployedBinding, DeployedExport } from "./downloaded-exports.js";
import type { ServiceMetadataRes } from "@cloudflare/workers-utils";
import { path } from "#api";
import listDeployments from "#operations/workers/deployments/list.js";
import getWorker from "#operations/workers/get.js";
import getVersion from "#operations/workers/versions/get.js";

type DeployedVersion = {
	main_module?: string;
	main_script_base64?: string;
	modules?: { name: string; content_base64: string; content_type?: string }[];
	bindings?: DeployedBinding[];
	compatibility_date?: string;
	compatibility_flags?: string[];
	limits?: { cpu_ms?: number; subrequests?: number };
	placement?: DeployedPlacement | null;
	assets?: object;
	containers?: { class_name: string }[];
	cache_options?: { enabled: boolean; cross_version_cache?: boolean };
	exports?: Record<string, DeployedExport>;
};

async function downloadDeployedVersion(
	client: Client,
	account: string,
	worker: string
) {
	const { deployments } = (await client.send(listDeployments, {
		account_id: account,
		script_name: worker,
		page: 1,
		per_page: 1,
	})) as {
		deployments: { versions: { version_id: string; percentage: number }[] }[];
	};
	const active = deployments[0]?.versions;
	const version = active?.[0];
	if (!active || !version) {
		throw new Error(`Worker ${worker} has no active deployment to download.`);
	}
	if (active.length !== 1 || version.percentage !== 100) {
		throw new Error(
			`Cannot download Worker ${worker} while traffic is split across versions.`
		);
	}
	return (await client.send(getVersion, {
		account_id: account,
		worker_id: worker,
		version_id: version.version_id,
		include: "modules",
	})) as DeployedVersion;
}

async function downloadReferencedDefaultEnvironments(
	client: Client,
	account: string,
	worker: string,
	environment: string,
	bindings: DeployedBinding[],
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

async function downloadDeployedDomains(
	client: Client,
	account: string,
	worker: string,
	environment: string
): Promise<DeployedDomain[]> {
	const domains = new Map<string, DeployedDomain>();
	const endpoint = path`/accounts/${account}/workers/domains/records`;
	for (let page = 0; ; page++) {
		const results = await requestApi<DeployedDomain[]>(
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

async function downloadWorker(worker: string) {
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
		`Worker ${worker} has no valid default environment to download.`
	);

	const envPath = `${servicePath}${path`/environments/${environment}`}`;
	const [routes, domains, subdomain, metadata, schedules, version, settings] =
		await Promise.all([
			requestApi<DeployedRoute[]>(client, "GET", `${envPath}/routes`, {
				query: { show_zonename: true },
			}),
			downloadDeployedDomains(client, account, worker, environment),
			requestApi<DeployedSubdomain>(client, "GET", `${envPath}/subdomain`),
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
			downloadDeployedVersion(client, account, worker),
			client.send(getWorker, {
				account_id: account,
				worker_id: worker,
			}) as Promise<{ logpush?: boolean }>,
		]);
	const { script } = metadata;
	const deployedBindings = version.bindings ?? [];
	if (
		version.assets ||
		deployedBindings.some((binding) => binding.type === "assets")
	) {
		throw new Error(
			"cf init --from-worker does not support Workers with static assets."
		);
	}
	if (version.containers?.length) {
		throw new Error(
			"cf init --from-worker cannot preserve container-backed Durable Objects."
		);
	}
	if (!script) {
		throw new Error(
			`Worker ${worker} has no uploaded script. Deploy the Worker before downloading it.`
		);
	}
	const { entrypoint, modules } = readWorkerModules(version);
	const [{ bindings, exports }, environments] = await Promise.all([
		downloadWorkerExports(
			client,
			account,
			worker,
			environment,
			deployedBindings,
			version.exports
		),
		downloadReferencedDefaultEnvironments(
			client,
			account,
			worker,
			environment,
			deployedBindings,
			script
		),
	]);
	const cache = version.cache_options;
	const config = renderDownloadedConfig({
		worker,
		entrypoint: `./src/${entrypoint}`,
		script: {
			...script,
			compatibility_date:
				version.compatibility_date ?? script.compatibility_date,
			compatibility_flags: version.compatibility_flags ?? [],
			limits: version.limits,
		},
		cache: cache && {
			enabled: cache.enabled,
			crossVersionCache: cache.cross_version_cache,
		},
		placement: version.placement,
		logpush: settings.logpush,
		bindings,
		routes,
		domains,
		subdomain,
		crons: schedules.schedules.map(({ cron }) => cron),
		exports,
		environments,
	});
	return { config, modules };
}

function readWorkerModules(version: DeployedVersion) {
	if (version.main_script_base64 !== undefined) {
		throw new Error(
			"cf init --from-worker only supports ES module Workers, not service-worker-format Workers."
		);
	}

	if (!version.main_module) {
		throw new Error("Worker content is missing its entrypoint.");
	}
	const entrypoint = safeModuleName(version.main_module);
	if (
		/\.py$/i.test(entrypoint) ||
		version.modules?.some(
			(module) =>
				module.content_type === "text/x-python" &&
				safeModuleName(module.name) === entrypoint
		)
	) {
		throw new Error(
			"cf init --from-worker does not support Python Workers. Use pywrangler to develop and deploy them."
		);
	}
	const modules = new Map<string, Buffer>();
	for (const module of version.modules ?? []) {
		const name = safeModuleName(module.name);
		if (modules.has(name)) {
			throw new Error(
				`Worker content contains duplicate module ${JSON.stringify(name)}.`
			);
		}
		modules.set(name, Buffer.from(module.content_base64, "base64"));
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

export async function scaffoldDownloadedWorker(
	worker: string,
	target: string,
	template: Record<string, string>,
	mode: string | undefined
): Promise<void> {
	log.info("Downloading Worker source and configuration");
	const { config, modules } = await withCloudflareDotEnv({ mode }, () =>
		downloadWorker(worker)
	);
	const project = await mkdtemp(join(tmpdir(), "cf-init-download-"));
	try {
		for (const [name, contents] of modules) {
			const destination = join(project, "src", name);
			await mkdir(dirname(destination), { recursive: true });
			await writeFile(destination, contents, {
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
