/** Miniflare lifecycle for `--local`. Loaded only through `local.ts`. */
import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { Miniflare, resolveDevRegistryPath } from "miniflare";
import { NO_LOCAL_EQUIVALENT } from "./local.js";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	findCloudflareConfig,
} from "./project-settings.js";

const COMPATIBILITY_DATE = "2026-08-15";
const LOCAL_EXPLORER_URL = "http://localhost/cdn-cgi/local/explorer/api";
const PRODUCTION_API_BASE = "https://api.cloudflare.com/client/v4";
const ACCOUNT_PATH_RE = /^\/accounts\/[^/]+/;
const STORAGE_CANDIDATE_PREFIX = "__miniflare_storage_candidate__-";
const STORAGE_CANDIDATE_STALE_MS = 10_000;
const WORKER_STALE_MS = 90_000;

// Miniflare requires one Worker, but requests go directly to the explorer.
const INERT_WORKER =
	"export default { fetch() { return new Response(null, { status: 404 }); } };";

function resolvePersistRoot(persistTo?: string): string {
	const root =
		persistTo !== undefined && persistTo !== ""
			? join(resolve(process.cwd(), persistTo), "v3")
			: resolveProjectPersistRoot();
	try {
		if (!statSync(root).isDirectory()) {
			throw new Error(`Local persistence path must be a directory: ${root}`);
		}
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code;
		if (code === "ENOENT") {
			// Miniflare creates a persistence tree on first use.
			return root;
		}
		if (code === "ENOTDIR") {
			throw new Error(`Local persistence path must be a directory: ${root}`, {
				cause: error,
			});
		}
		throw error;
	}
	return root;
}

// Matches the Cloudflare Vite plugin's default, so `--local` reads the state
// that a Vite-based `cf dev` writes.
function resolveProjectPersistRoot(): string {
	const configPath = findCloudflareConfig();
	if (configPath === null) {
		throw new Error(
			`No ${CLOUDFLARE_CONFIG_FILENAME} found in this directory or any parent. ` +
				"Run the command inside a project, or pass --persist-to <dir> to choose where local state is stored."
		);
	}
	return join(dirname(configPath), ".cloudflare", "state", "v3");
}

interface LocalSession {
	mf: Miniflare;
	isolatedPersistRoot: string;
	syntheticCandidates: string[];
}

let session: LocalSession | undefined;

const PROJECT_CONFIG_FILES = [
	CLOUDFLARE_CONFIG_FILENAME,
	"wrangler.jsonc",
	"wrangler.json",
	"wrangler.toml",
];

function findProjectDirForPersistRoot(
	persistRoot: string,
	persistTo?: string
): string | null {
	if (persistTo === undefined || persistTo === "") {
		const configPath = findCloudflareConfig();
		return configPath !== null ? dirname(configPath) : null;
	}
	// When --persist-to points at `<project>/.cloudflare/state`, inspect that project.
	if (
		basename(persistRoot) === "v3" &&
		basename(dirname(persistRoot)) === "state" &&
		basename(dirname(dirname(persistRoot))) === ".cloudflare"
	) {
		const candidateDir = dirname(dirname(dirname(persistRoot)));
		if (
			PROJECT_CONFIG_FILES.some((name) => existsSync(join(candidateDir, name)))
		) {
			return candidateDir;
		}
	}
	return null;
}

function readProjectMatcher(
	persistRoot: string,
	persistTo?: string
): ((workerName: string) => boolean) | null {
	const projectDir = findProjectDirForPersistRoot(persistRoot, persistTo);
	if (projectDir === null) {
		return null;
	}
	const configTexts: string[] = [];
	for (const file of PROJECT_CONFIG_FILES) {
		const fullPath = join(projectDir, file);
		if (existsSync(fullPath)) {
			try {
				configTexts.push(readFileSync(fullPath, "utf8"));
			} catch {
				// Ignore unreadable config files.
			}
		}
	}
	let packageName: string | undefined;
	const pkgPath = join(projectDir, "package.json");
	if (existsSync(pkgPath)) {
		try {
			const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
				name?: unknown;
			};
			if (typeof pkg.name === "string") {
				packageName = pkg.name;
			}
		} catch {
			// Ignore invalid package.json.
		}
	}
	const combinedConfig = configTexts.join("\n");
	return (workerName: string) => {
		if (packageName === workerName) {
			return true;
		}
		const escaped = workerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		return new RegExp(`["'\`]${escaped}["'\`]`).test(combinedConfig);
	};
}

function removeSyntheticCandidates(paths: readonly string[]): void {
	for (const path of paths) {
		try {
			rmSync(path, { force: true });
		} catch {
			// Ignore cleanup failure.
		}
	}
}

/**
 * Dev sessions started without explicit shared storage (such as `cf dev` via
 * `@cloudflare/vite-plugin`) do not register a storage candidate entry in the dev
 * registry, preventing Miniflare's local explorer from aggregating Workflows and
 * other shared-storage-scoped resources. We bridge active peers in the registry
 * during ephemeral `--local` commands and clean them up on session disposal.
 */
function bridgeDevRegistryStorageCandidates(
	persistRoot: string,
	persistTo?: string
): string[] {
	const synthetic: string[] = [];
	try {
		const registryPath = resolveDevRegistryPath();
		if (!existsSync(registryPath)) {
			return synthetic;
		}

		const now = Date.now();
		const files = readdirSync(registryPath);
		const existingCandidates = new Set<string>();
		for (const file of files) {
			if (!file.startsWith(STORAGE_CANDIDATE_PREFIX)) {
				continue;
			}
			try {
				const stats = statSync(join(registryPath, file));
				if (now - stats.mtimeMs <= STORAGE_CANDIDATE_STALE_MS) {
					existingCandidates.add(file.slice(STORAGE_CANDIDATE_PREFIX.length));
				}
			} catch {
				// Ignore unreadable candidate files.
			}
		}

		const matchesProject = readProjectMatcher(persistRoot, persistTo);
		const storageScope = resolve(persistRoot);

		for (const file of files) {
			if (file.startsWith(".") || file.startsWith(STORAGE_CANDIDATE_PREFIX)) {
				continue;
			}
			const defPath = join(registryPath, file);
			try {
				const stats = statSync(defPath);
				if (now - stats.mtimeMs > WORKER_STALE_MS) {
					continue;
				}
				const def = JSON.parse(readFileSync(defPath, "utf8")) as {
					instanceId?: string;
					debugPortAddress?: string;
					storageScope?: string;
				};
				if (
					def.instanceId &&
					def.debugPortAddress &&
					!def.storageScope &&
					!existingCandidates.has(def.instanceId)
				) {
					if (matchesProject !== null && !matchesProject(file)) {
						continue;
					}
					const candidatePath = join(
						registryPath,
						`${STORAGE_CANDIDATE_PREFIX}${def.instanceId}`
					);
					writeFileSync(
						candidatePath,
						JSON.stringify({
							debugPortAddress: def.debugPortAddress,
							defaultEntrypointService: "",
							userWorkerService: "",
							storageScope,
							instanceId: def.instanceId,
						})
					);
					existingCandidates.add(def.instanceId);
					synthetic.push(candidatePath);
				}
			} catch {
				// Ignore errors for individual files.
			}
		}
	} catch {
		// Ignore dev registry inspection errors.
	}
	return synthetic;
}

function startSession(persistRoot: string, persistTo?: string): LocalSession {
	const isolatedPersistRoot = mkdtempSync(
		join(tmpdir(), `cf-local-isolated-${process.pid}-`)
	);
	const syntheticCandidates = bridgeDevRegistryStorageCandidates(
		persistRoot,
		persistTo
	);
	try {
		const mf = new Miniflare({
			unsafeLocalExplorer: true,
			// The inert worker and explorer do not consume real Request.cf data.
			// Keep local commands offline and avoid writing a project-level cache.
			cf: false,
			resourcePersistencePath: persistRoot,
			unsafeEnableSharedStorage: true,
			isolatedResourcePersistencePath: isolatedPersistRoot,
			workers: [
				{
					config: {
						name: `cf-local-${randomUUID()}`,
						compatibilityDate: COMPATIBILITY_DATE,
						manifest: {
							mainModule: "cf-local.mjs",
							modules: {
								"cf-local.mjs": {
									type: "esm",
									contents: INERT_WORKER,
								},
							},
						},
					},
				},
			],
			// No port: use an ephemeral loopback port.
		} as ConstructorParameters<typeof Miniflare>[0]);

		return { mf, isolatedPersistRoot, syntheticCandidates };
	} catch (error) {
		removeSyntheticCandidates(syntheticCandidates);
		rmSync(isolatedPersistRoot, { recursive: true, force: true });
		throw error;
	}
}

// Return error envelopes because the SDK discards messages from thrown fetch
// errors. See test_bugs/sdk-swallows-fetch-errors.md.
export async function dispatchLocal(
	request: Request,
	persistTo?: string,
	apiBaseUrl?: string
): Promise<Response> {
	const requestUrl = new URL(request.url);
	const basePath = new URL(apiBaseUrl ?? PRODUCTION_API_BASE).pathname.replace(
		/\/+$/,
		""
	);
	const path = requestUrl.pathname.slice(basePath.length);
	const stripped = path.replace(ACCOUNT_PATH_RE, "") || "/";
	const url = `${LOCAL_EXPLORER_URL}${stripped}${requestUrl.search}`;
	const headers = new Headers(request.headers);
	headers.delete("Authorization");
	headers.delete("X-Auth-Key");
	headers.set("Host", "localhost");

	let active: LocalSession;
	try {
		active = session ??= startSession(resolvePersistRoot(persistTo), persistTo);
	} catch (error) {
		return errorEnvelope(
			500,
			`Could not start the local runtime: ${describe(error)}`
		);
	}

	let response: Response;
	try {
		// Miniflare uses its own undici types, so pass a plain init.
		const init: Record<string, unknown> = {
			method: request.method,
			headers: [...headers],
			redirect: "manual",
			signal: request.signal,
		};
		if (request.body !== null) {
			init.body = request.body;
			init.duplex = "half";
		}
		response = (await active.mf.dispatchFetch(
			url,
			init as Parameters<Miniflare["dispatchFetch"]>[1]
		)) as unknown as Response;
	} catch (error) {
		return errorEnvelope(
			500,
			`The local runtime failed to answer: ${describe(error)}`
		);
	}

	if (
		response.status === 404 &&
		response.headers.get("content-type")?.includes("json") !== true
	) {
		// Explorer resource errors are JSON; Hono's unmatched route is not.
		await response.body?.cancel();
		const route = new URL(url).pathname.replace(/^.*\/explorer\/api/, "");
		return errorEnvelope(
			404,
			`${NO_LOCAL_EQUIVALENT} The local explorer API does not ` +
				`implement ${request.method} ${route}.`
		);
	}
	return response;
}

function errorEnvelope(status: number, message: string): Response {
	return new Response(
		JSON.stringify({
			success: false,
			errors: [{ message }],
			messages: [],
			result: null,
		}),
		{ status, headers: { "content-type": "application/json" } }
	);
}

function describe(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

// Disposal is required: workerd and the loopback server keep Node alive.
export async function disposeLocalSession(): Promise<void> {
	const active = session;
	session = undefined;
	if (active === undefined) {
		return;
	}
	try {
		const { mf, isolatedPersistRoot, syntheticCandidates } = active;
		await mf.dispose().finally(() => {
			removeSyntheticCandidates(syntheticCandidates);
			rmSync(isolatedPersistRoot, { recursive: true, force: true });
		});
	} catch {
		// Never mask the command's outcome with cleanup failure.
	}
}
