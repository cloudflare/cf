import { DEFAULT_COMPAT_DATE } from "@cloudflare/workers-utils";
import type {
	Bindings,
	CustomDomain,
	DurableObjectCreatedExportOptions,
	Exports,
	Triggers,
	WorkerConfig,
} from "../../config.js";
import type {
	ServiceMetadataRes,
	WorkerMetadataBinding,
} from "@cloudflare/workers-utils";

export type DeployedDomain = {
	hostname: string;
	enabled?: boolean;
	previews_enabled?: boolean;
};

export type DeployedRoute = { pattern: string; zone_name?: string };
export type DeployedSubdomain = {
	enabled: boolean;
	previews_enabled: boolean;
};

type DownloadedConfig = {
	worker: string;
	entrypoint: string;
	script: NonNullable<ServiceMetadataRes["default_environment"]["script"]>;
	bindings: WorkerMetadataBinding[];
	routes: DeployedRoute[];
	domains: DeployedDomain[];
	subdomain: DeployedSubdomain;
	crons: string[];
	storage: ReadonlyMap<string, "sqlite" | "legacy-kv">;
	environments: ReadonlyMap<string, string>;
};

export function isLocalDurableObject(
	binding: WorkerMetadataBinding,
	worker: string,
	environment: string | undefined
): binding is Extract<
	WorkerMetadataBinding,
	{ type: "durable_object_namespace" }
> {
	return (
		binding.type === "durable_object_namespace" &&
		(!binding.script_name || binding.script_name === worker) &&
		(!binding.environment || binding.environment === environment)
	);
}

function renderKey(key: string): string {
	if (key === "__proto__") {
		return '["__proto__"]';
	}
	return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
}

function renderValue(value: unknown, depth: number): string {
	if (Array.isArray(value)) {
		if (value.every((entry) => entry === null || typeof entry !== "object")) {
			return `[${value.map((entry) => renderValue(entry, depth)).join(", ")}]`;
		}
		return renderBlock(
			"[",
			"]",
			value.map((entry) => renderValue(entry, depth + 1)),
			depth
		);
	}
	if (value !== null && typeof value === "object") {
		return renderBlock("{", "}", renderFields(value, depth + 1), depth);
	}
	return JSON.stringify(value);
}

function renderFields(value: object, depth: number): string[] {
	return Object.entries(value).flatMap(([key, entry]) =>
		entry === undefined
			? []
			: [`${renderKey(key)}: ${renderValue(entry, depth)}`]
	);
}

function renderBlock(
	open: string,
	close: string,
	entries: string[],
	depth: number
): string {
	return entries.length === 0
		? `${open}${close}`
		: `${open}\n${entries.map((entry) => `${"\t".repeat(depth + 1)}${entry},\n`).join("")}${"\t".repeat(depth)}${close}`;
}

function bindingCall<Method extends keyof Bindings>(
	method: Method,
	...args: Parameters<Bindings[Method]>
): string {
	return `bindings.${method}(${args.map((arg) => renderValue(arg, 3)).join(", ")})`;
}

function triggerCall<Method extends keyof Triggers>(
	method: Method,
	...args: Parameters<Triggers[Method]>
): string {
	return `triggers.${method}(${args.map((arg) => renderValue(arg, 3)).join(", ")})`;
}

function resolveWorkerName(
	environments: ReadonlyMap<string, string>,
	service: string,
	environment?: string
): string {
	if (environment && environments.get(service) !== environment) {
		throw new Error(
			`Cannot download a reference to environment ${JSON.stringify(environment)} of Worker ${JSON.stringify(service)}: cloudflare.config.ts can only target the Worker's default environment by name.`
		);
	}
	return service;
}

function unsupportedBinding(binding: WorkerMetadataBinding): never {
	throw new Error(
		`Cannot download binding ${JSON.stringify(binding.name)} of type ${JSON.stringify(binding.type)} into cloudflare.config.ts.`
	);
}

function renderFederatedCredential(
	binding: Extract<WorkerMetadataBinding, { type: "federated_credential" }>
): string {
	const { provider, audience } = binding;
	switch (provider) {
		case "aws":
			return bindingCall("federatedCredential", {
				provider,
				audience,
				roleArn: binding.role_arn,
				region: binding.region,
			});
		case "gcp": {
			const {
				workload_identity_provider: workloadIdentityProvider,
				service_account: serviceAccount,
				target_url: targetUrl,
				scopes,
				subject,
			} = binding;
			const common = { provider, audience, workloadIdentityProvider } as const;
			if (targetUrl !== undefined) {
				return serviceAccount && scopes === undefined && subject === undefined
					? bindingCall("federatedCredential", {
							...common,
							serviceAccount,
							targetUrl,
						})
					: unsupportedBinding(binding);
			}
			if (subject !== undefined) {
				return serviceAccount && scopes
					? bindingCall("federatedCredential", {
							...common,
							serviceAccount,
							scopes,
							subject,
						})
					: unsupportedBinding(binding);
			}
			return bindingCall("federatedCredential", {
				...common,
				serviceAccount,
				scopes,
			});
		}
		case "anthropic":
			return bindingCall("federatedCredential", {
				provider,
				audience,
				organizationId: binding.organization_id,
				federationRuleId: binding.federation_rule_id,
				serviceAccountId: binding.service_account_id,
				workspaceId: binding.workspace_id,
			});
		case "openai":
			return bindingCall("federatedCredential", {
				provider,
				audience,
				identityProviderId: binding.identity_provider_id,
				serviceAccountId: binding.service_account_id,
			});
		default:
			return unsupportedBinding(binding);
	}
}

function renderBinding(
	binding: WorkerMetadataBinding,
	worker: string,
	workerName: (service: string, environment?: string) => string
): string {
	switch (binding.type) {
		case "plain_text":
			return bindingCall("text", binding.text);
		case "json":
			return bindingCall("json", binding.json);
		case "secret_text":
			return bindingCall("secret");
		case "kv_namespace":
			return bindingCall("kv", { id: binding.namespace_id });
		case "d1":
			return bindingCall("d1", { id: binding.id });
		case "r2_bucket":
			return bindingCall("r2", {
				name: binding.bucket_name,
				jurisdiction: binding.jurisdiction,
			});
		case "queue":
			return bindingCall("queue", {
				name: binding.queue_name,
				deliveryDelay: binding.delivery_delay,
			});
		case "browser":
			return bindingCall("browser");
		case "analytics":
			return bindingCall("analyticsSql");
		case "otlp":
			return bindingCall("otlp");
		case "analytics_engine":
			return bindingCall("analyticsEngineDataset", { name: binding.dataset });
		case "ai":
			if (binding.staging) {
				throw new Error(
					`Cannot download Workers AI binding ${JSON.stringify(binding.name)}: cloudflare.config.ts cannot preserve the staging setting.`
				);
			}
			return bindingCall("ai");
		case "ai_search":
			return bindingCall("aiSearch", { name: binding.instance_name });
		case "ai_search_namespace":
			return bindingCall("aiSearchNamespace", { namespace: binding.namespace });
		case "images":
			return bindingCall("images");
		case "stream":
			return bindingCall("stream");
		case "media":
			return bindingCall("media");
		case "secrets_store_secret":
			return bindingCall("secretsStoreSecret", {
				storeId: binding.store_id,
				secretName: binding.secret_name,
			});
		case "artifacts":
			return bindingCall("artifacts", { namespace: binding.namespace });
		case "agent_memory":
			return bindingCall("agentMemory", { namespace: binding.namespace });
		case "flagship":
			return bindingCall("flagship", { id: binding.app_id });
		case "realtimekit":
			return bindingCall("realtimeKit", { id: binding.app_id });
		case "service":
			if (binding.cross_account_grant) {
				return unsupportedBinding(binding);
			}
			return bindingCall("worker", {
				worker: workerName(binding.service, binding.environment),
				exportName: binding.entrypoint,
			});
		case "dispatch_namespace":
			return bindingCall("dispatchNamespace", {
				namespace: binding.namespace,
				outbound: binding.outbound && {
					worker: workerName(
						binding.outbound.worker.service,
						binding.outbound.worker.environment
					),
					parameters: binding.outbound.params?.map(({ name }) => name),
				},
			});
		case "logfwdr":
			return bindingCall("logfwdr", { destination: binding.destination });
		case "version_metadata":
			return bindingCall("versionMetadata");
		case "send_email":
			return bindingCall("sendEmail", {
				allowedSenderAddresses: binding.allowed_sender_addresses,
				...(binding.destination_address !== undefined
					? { destinationAddress: binding.destination_address }
					: binding.allowed_destination_addresses !== undefined
						? {
								allowedDestinationAddresses:
									binding.allowed_destination_addresses,
							}
						: {}),
			});
		case "vectorize":
			return bindingCall("vectorize", { name: binding.index_name });
		case "hyperdrive":
			return bindingCall("hyperdrive", { id: binding.id });
		case "mtls_certificate":
			return bindingCall("mtlsCertificate", { id: binding.certificate_id });
		case "pipelines":
			if (binding.stream) {
				return bindingCall("pipeline", { streamId: binding.stream });
			}
			if (binding.pipeline) {
				throw new Error(
					`Cannot download Pipelines binding ${JSON.stringify(binding.name)}: cloudflare.config.ts requires a stream ID and cannot preserve a legacy pipeline reference.`
				);
			}
			return unsupportedBinding(binding);
		case "k2":
			return bindingCall("k2", { id: binding.stream });
		case "workflow":
			return bindingCall("workflow", {
				name: binding.workflow_name,
				worker: binding.script_name ?? worker,
				exportName: binding.class_name,
			});
		case "durable_object_namespace":
			return bindingCall("durableObject", {
				worker: workerName(binding.script_name ?? worker, binding.environment),
				exportName: binding.class_name,
			});
		case "worker_loader":
			return bindingCall("workerLoader");
		case "ratelimit":
			if (
				"scope" in binding &&
				binding.scope !== undefined &&
				binding.scope !== "local"
			) {
				throw new Error(
					`Cannot download rate-limit binding ${JSON.stringify(binding.name)}: cloudflare.config.ts cannot preserve scope ${JSON.stringify(binding.scope)}.`
				);
			}
			return bindingCall("rateLimit", {
				namespace: binding.namespace_id,
				simple: binding.simple,
			});
		case "vpc_service":
			return bindingCall("vpcService", { id: binding.service_id });
		case "vpc_network":
			return binding.tunnel_id
				? bindingCall("vpcNetwork", { tunnelId: binding.tunnel_id })
				: binding.network_id
					? bindingCall("vpcNetwork", { networkId: binding.network_id })
					: unsupportedBinding(binding);
		case "oidc_token":
			return bindingCall("oidcToken", {
				audience: binding.audience,
				alg: binding.alg,
			});
		case "federated_credential":
			return renderFederatedCredential(binding);
		default:
			return unsupportedBinding(binding);
	}
}

function renderObservability(
	observability: DownloadedConfig["script"]["observability"]
): WorkerConfig["observability"] {
	if (!observability) {
		return undefined;
	}
	const {
		enabled,
		head_sampling_rate,
		redact_query_string,
		issues,
		logs,
		traces,
	} = observability;
	return {
		enabled,
		headSamplingRate: head_sampling_rate,
		redactQueryString: redact_query_string,
		issues: issues && { enabled: issues.enabled },
		logs: logs && {
			enabled: logs.enabled,
			headSamplingRate: logs.head_sampling_rate,
			invocationLogs: logs.invocation_logs,
			persist: logs.persist,
			destinations: logs.destinations,
		},
		traces: traces && {
			enabled: traces.enabled,
			headSamplingRate: traces.head_sampling_rate,
			persist: traces.persist,
			destinations: traces.destinations,
		},
	};
}

export function renderDownloadedConfig({
	worker,
	entrypoint,
	script,
	bindings,
	routes,
	domains,
	subdomain,
	crons,
	storage,
	environments,
}: DownloadedConfig): string {
	const workerName = (service: string, environment?: string) =>
		resolveWorkerName(environments, service, environment);
	const settings = {
		name: worker,
		compatibilityDate: script.compatibility_date ?? DEFAULT_COMPAT_DATE,
		compatibilityFlags: script.compatibility_flags?.length
			? script.compatibility_flags
			: undefined,
		entrypoint,
		workersDev: subdomain.enabled,
		previewUrls: subdomain.previews_enabled,
		placement:
			script.placement_mode === "smart" ? { mode: "smart" } : undefined,
		limits: script.limits
			? { cpuMs: script.limits.cpu_ms, subrequests: script.limits.subrequests }
			: undefined,
		observability: renderObservability(script.observability),
		tailConsumers: script.tail_consumers?.map(({ service, environment }) => ({
			worker: workerName(service, environment),
		})),
		domains: domains.length
			? domains.map<string | CustomDomain>(
					({ hostname, enabled = true, previews_enabled = false }) => {
						if (!enabled && !previews_enabled) {
							throw new Error(
								`Cannot download custom domain ${JSON.stringify(hostname)}: cloudflare.config.ts cannot preserve a domain with both production and previews disabled.`
							);
						}
						return previews_enabled
							? { hostname, production: enabled, previews: true }
							: hostname;
					}
				)
			: undefined,
	} satisfies Omit<WorkerConfig, "env" | "exports" | "triggers">;
	const helpers = ["defineConfig"];
	const fields = renderFields(settings, 2);
	if (bindings.length) {
		helpers.unshift("bindings");
		fields.push(
			`env: ${renderBlock(
				"{",
				"}",
				bindings.map(
					(binding) =>
						`${renderKey(binding.name)}: ${renderBinding(binding, worker, workerName)}`
				),
				2
			)}`
		);
	}
	const exports = new Map<string, string>();
	for (const binding of bindings) {
		if (isLocalDurableObject(binding, worker, environments.get(worker))) {
			const backend = storage.get(binding.class_name);
			if (!backend) {
				throw new Error(
					`Could not determine the storage backend of Durable Object ${JSON.stringify(binding.class_name)}.`
				);
			}
			exports.set(
				binding.class_name,
				`exports.durableObject(${renderValue({ storage: backend } satisfies DurableObjectCreatedExportOptions, 3)})`
			);
		} else if (
			binding.type === "workflow" &&
			(!binding.script_name || binding.script_name === worker)
		) {
			exports.set(
				binding.class_name,
				`exports.workflow(${renderValue({ name: binding.workflow_name } satisfies Parameters<Exports["workflow"]>[0], 3)})`
			);
		}
	}
	if (exports.size) {
		helpers.push("exports");
		fields.push(
			`exports: ${renderBlock(
				"{",
				"}",
				[...exports].map(([name, value]) => `${renderKey(name)}: ${value}`),
				2
			)}`
		);
	}
	if (routes.length || crons.length) {
		helpers.push("triggers");
		fields.push(
			`triggers: ${renderBlock(
				"[",
				"]",
				[
					...routes.map(({ pattern, zone_name }) =>
						triggerCall("fetch", { pattern, zone: zone_name })
					),
					...crons.map((schedule) => triggerCall("scheduled", { schedule })),
				],
				2
			)}`
		);
	}
	return `import { ${helpers.join(", ")} } from "cf/config";\n\nexport default defineConfig({\n\tworker: ${renderBlock("{", "}", fields, 1)},\n});\n`;
}
