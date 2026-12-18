import { DEFAULT_COMPAT_DATE } from "@cloudflare/workers-utils";
import { getNodeCompat } from "@cloudflare/workers-utils/node-compat";
import type {
	Bindings,
	CustomDomain,
	Triggers,
	WorkerConfig,
} from "../../config.js";
import type {
	DownloadedBinding,
	DownloadedExport,
} from "./downloaded-exports.js";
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

type PlacementTarget = { region?: string; host?: string; hostname?: string };

export type DeployedPlacement = PlacementTarget & {
	mode?: string;
	hint?: string;
	target?: PlacementTarget[];
};

export type DeployedObservability = NonNullable<
	NonNullable<
		ServiceMetadataRes["default_environment"]["script"]
	>["observability"]
>;

type DownloadedConfig = {
	worker: string;
	entrypoint: string;
	script: {
		compatibility_date?: string;
		compatibility_flags?: string[];
		limits?: { cpu_ms?: number; subrequests?: number };
		observability?: DeployedObservability;
		tail_consumers?: { name: string }[];
	};
	bindings: DownloadedBinding[];
	routes: DeployedRoute[];
	domains: DeployedDomain[];
	subdomain: DeployedSubdomain;
	crons: string[];
	exports: ReadonlyMap<string, DownloadedExport>;
	cache?: WorkerConfig["cache"];
	placement?: DeployedPlacement | null;
	logpush?: WorkerConfig["logpush"];
	environments: ReadonlyMap<string, string>;
};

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
	binding: DownloadedBinding,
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
			if (
				binding.props !== undefined &&
				(binding.props === null ||
					typeof binding.props !== "object" ||
					Array.isArray(binding.props))
			) {
				throw new Error(
					`Cannot download service binding ${JSON.stringify(binding.name)}: its props must be an object.`
				);
			}
			return bindingCall("worker", {
				worker: workerName(binding.service, binding.environment),
				exportName: binding.entrypoint,
				props: binding.props,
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
		case "ratelimit": {
			const { scope } = binding as { scope?: unknown };
			if (scope !== undefined && scope !== "local" && scope !== "global") {
				throw new Error(
					`Cannot download rate-limit binding ${JSON.stringify(binding.name)}: cloudflare.config.ts cannot preserve scope ${JSON.stringify(scope)}.`
				);
			}
			return bindingCall("rateLimit", {
				namespace: binding.namespace_id,
				simple: binding.simple,
				scope: scope === "global" ? scope : undefined,
			});
		}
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

function renderPlacement(
	placement: DownloadedConfig["placement"]
): WorkerConfig["placement"] {
	if (!placement) {
		return undefined;
	}
	const { mode, hint, target, ...directTarget } = placement;
	const targets: PlacementTarget[] = [];
	if (
		directTarget.region !== undefined ||
		directTarget.host !== undefined ||
		directTarget.hostname !== undefined
	) {
		targets.push(directTarget);
	}
	if (target) {
		targets.push(...target);
	}
	if (targets.length === 0) {
		if (mode === "smart") {
			return { mode, hint };
		}
		if (mode === "off" && hint === undefined) {
			return { mode };
		}
	}
	const [singleTarget] = targets;
	if (
		singleTarget &&
		targets.length === 1 &&
		hint === undefined &&
		(mode === undefined || mode === "targeted")
	) {
		const { region, host, hostname } = singleTarget;
		if (region && host === undefined && hostname === undefined) {
			return { region };
		}
		if (host && region === undefined && hostname === undefined) {
			return { host };
		}
		if (hostname && region === undefined && host === undefined) {
			return { hostname };
		}
	}
	throw new Error(
		"cf init --from-worker cannot preserve this Worker placement in cloudflare.config.ts."
	);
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
	exports,
	cache,
	placement,
	logpush,
	environments,
}: DownloadedConfig): string {
	const workerName = (service: string, environment?: string) =>
		resolveWorkerName(environments, service, environment);
	const compatibilityDate = script.compatibility_date ?? DEFAULT_COMPAT_DATE;
	const compatibilityFlags = script.compatibility_flags ?? [];
	if (getNodeCompat(compatibilityDate, compatibilityFlags).mode === "v1") {
		throw new Error(
			`Cannot download Worker ${worker}: its deployed settings enable Node.js compatibility v1, which the generated Vite project does not support. Migrate the Worker to Node.js compatibility v2 before downloading it.`
		);
	}
	const settings = {
		name: worker,
		compatibilityDate,
		compatibilityFlags: compatibilityFlags.length
			? compatibilityFlags
			: undefined,
		entrypoint,
		workersDev: subdomain.enabled,
		previewUrls: subdomain.previews_enabled,
		cache,
		placement: renderPlacement(placement),
		limits: script.limits
			? { cpuMs: script.limits.cpu_ms, subrequests: script.limits.subrequests }
			: undefined,
		logpush,
		observability: renderObservability(script.observability),
		tailConsumers: script.tail_consumers?.length
			? script.tail_consumers.map(({ name }) => ({ worker: name }))
			: undefined,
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
	if (exports.size) {
		helpers.push("exports");
		fields.push(
			`exports: ${renderBlock(
				"{",
				"}",
				[...exports].map(([name, { type, options }]) => {
					const argument =
						type === "worker" && !options.cache ? "" : renderValue(options, 3);
					return `${renderKey(name)}: exports.${type}(${argument})`;
				}),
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
