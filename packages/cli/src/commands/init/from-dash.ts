import {
	cp,
	mkdir,
	mkdtemp,
	readdir,
	rm,
	unlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { migrateBundler, migrateWranglerConfig } from "@cloudflare/autoconfig";
import { constructWranglerConfig } from "@cloudflare/workers-utils/config";
import {
	createCommandClient,
	getAccountId,
	requestApi,
} from "../../lib/auth.js";
import { withCloudflareDotEnv } from "../../lib/dotenv.js";
import { fetchRawResponse } from "../../lib/raw-fetch.js";
import { log } from "../../lib/ui/log.js";
import { writeWorkerFiles } from "./template.js";
import type { Client } from "#api";
import type { ServiceMetadataRes } from "@cloudflare/workers-utils";
import { path } from "#api";

type WorkerConfigInputs = Parameters<typeof constructWranglerConfig>[0];
type DashboardDomain = {
	hostname: string;
	enabled?: boolean;
	previews_enabled?: boolean;
};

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
	if (!environment || environment === "." || environment === "..") {
		throw new Error(
			`Worker ${worker} has no valid default environment to import.`
		);
	}

	const envPath = `${servicePath}${path`/environments/${environment}`}`;
	const [bindings, routes, domains, subdomain, metadata, schedules] =
		await Promise.all([
			requestApi<WorkerConfigInputs["bindings"]>(
				client,
				"GET",
				`${envPath}/bindings`
			),
			requestApi<WorkerConfigInputs["routes"]>(
				client,
				"GET",
				`${envPath}/routes`,
				{
					query: { show_zonename: true },
				}
			),
			downloadDashboardDomains(client, account, worker, environment),
			requestApi<WorkerConfigInputs["subdomain"]>(
				client,
				"GET",
				`${envPath}/subdomain`
			),
			requestApi<ServiceMetadataRes["default_environment"]>(
				client,
				"GET",
				envPath
			),
			requestApi<{ schedules: WorkerConfigInputs["schedules"] }>(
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
	const response = await fetchRawResponse(`${envPath}/content/v2`);
	const { entrypoint, modules } = await readWorkerModules(response);
	const config = constructWranglerConfig({
		name: worker,
		entrypoint: `src/${entrypoint}`,
		compatibility_date: script.compatibility_date,
		compatibility_flags: script.compatibility_flags,
		tags: script.tags,
		migration_tag: script.migration_tag,
		tail_consumers: script.tail_consumers,
		observability: script.observability,
		limits: script.limits,
		placement: script.placement_mode
			? { mode: script.placement_mode }
			: undefined,
		logpush: undefined,
		bindings,
		routes,
		domains: [],
		subdomain,
		schedules: schedules.schedules,
	});
	if (domains.length > 0) {
		config.routes = [
			...(config.routes ?? []),
			...domains.map(({ hostname, enabled, previews_enabled }) => ({
				pattern: hostname,
				custom_domain: true,
				...(enabled === false || previews_enabled === true
					? { enabled, previews_enabled }
					: {}),
			})),
		];
	}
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
		const configPath = join(project, "wrangler.jsonc");
		await writeFile(configPath, JSON.stringify(config, null, 2), {
			flag: "wx",
		});
		const {
			"cloudflare.config.ts": _config,
			"src/index.ts": _entrypoint,
			"test/index.test.ts": _test,
			...files
		} = template;
		await writeWorkerFiles(project, files);

		const settings = await migrateWranglerConfig(configPath);
		const build = await migrateBundler(configPath, {
			bundler: "vite",
			installDependencies: false,
		});
		const needsIntervention =
			settings.status === "needs-intervention" ||
			build.status === "needs-intervention";
		if (!needsIntervention) {
			await unlink(configPath);
		}
		await mkdir(target, { recursive: true });
		for (const entry of await readdir(project)) {
			await cp(join(project, entry), join(target, entry), {
				recursive: true,
				force: false,
				errorOnExist: true,
			});
		}
		for (const followUp of [...settings.followUps, ...build.followUps]) {
			log.warn(followUp.message);
		}
		if (needsIntervention) {
			throw new Error(
				`Imported the Worker into ${target}, but its configuration requires manual changes. A Wrangler-format configuration was kept for reference.`
			);
		}
	} finally {
		await rm(project, { recursive: true, force: true });
	}
}
