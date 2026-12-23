/** Miniflare lifecycle for `--local`. Loaded only through `local.ts`. */
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { getCloudflareApiBaseUrl } from "@cloudflare/workers-utils/compliance";
import { Miniflare } from "miniflare";
import { getComplianceRegion } from "./context.js";
import { localExplorerPath, NO_LOCAL_EQUIVALENT } from "./local.js";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	findCloudflareConfig,
} from "./project-settings.js";

const COMPATIBILITY_DATE = "2026-08-15";
const LOCAL_EXPLORER_URL = "http://localhost/cdn-cgi/local/explorer/api";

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
}

let session: LocalSession | undefined;

function startSession(
	persistRoot: string,
	{ isolated = false }: { isolated?: boolean } = {}
): LocalSession {
	const isolatedPersistRoot = mkdtempSync(
		join(tmpdir(), `cf-local-isolated-${process.pid}-`)
	);
	try {
		const mf = new Miniflare({
			unsafeLocalExplorer: true,
			// The inert worker and explorer do not consume real Request.cf data.
			// Keep local commands offline and avoid writing a project-level cache.
			cf: false,
			resourcePersistencePath: persistRoot,
			unsafeEnableSharedStorage: !isolated,
			...(isolated ? { enableDevRegistry: false } : {}),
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

		return { mf, isolatedPersistRoot };
	} catch (error) {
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
	const stripped = localExplorerPath(requestUrl.pathname, apiBaseUrl);
	const url = `${LOCAL_EXPLORER_URL}${stripped}${requestUrl.search}`;
	const headers = new Headers(request.headers);
	headers.delete("Authorization");
	headers.delete("X-Auth-Key");
	headers.set("Host", "localhost");

	let active: LocalSession;
	try {
		active = session ??= startSession(resolvePersistRoot(persistTo));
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

	if (isUnmatchedRoute(response)) {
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

// Explorer resource errors are JSON; Hono's unmatched route is not.
function isUnmatchedRoute(response: Response): boolean {
	return (
		response.status === 404 &&
		response.headers.get("content-type")?.includes("json") !== true
	);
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
	if (active !== undefined) {
		await closeSession(active);
	}
}

async function closeSession({
	mf,
	isolatedPersistRoot,
}: LocalSession): Promise<void> {
	try {
		await mf
			.dispose()
			.finally(() =>
				rmSync(isolatedPersistRoot, { recursive: true, force: true })
			);
	} catch {
		// Never mask the command's outcome with cleanup failure.
	}
}

// Dry runs ask the explorer's own router, in a throwaway session with no
// project state, dev registry, or shared storage, so a route check cannot
// touch the user's data or a running dev server.
async function explorerHasRoute(
	method: string,
	path: string
): Promise<boolean> {
	const scratch = mkdtempSync(
		join(tmpdir(), `cf-local-dry-run-${process.pid}-`)
	);
	let probe: LocalSession | undefined;
	try {
		try {
			probe = startSession(join(scratch, "v3"), { isolated: true });
		} catch (error) {
			throw new Error(`Could not start the local runtime: ${describe(error)}`, {
				cause: error,
			});
		}
		let response: Response;
		try {
			// Hono matches routes on method and path alone, so no body is needed.
			response = (await probe.mf.dispatchFetch(`${LOCAL_EXPLORER_URL}${path}`, {
				method,
				headers: { Host: "localhost" },
				redirect: "manual",
			})) as unknown as Response;
		} catch (error) {
			throw new Error(
				`The local runtime failed to answer: ${describe(error)}`,
				{ cause: error }
			);
		}
		await response.body?.cancel();
		return !isUnmatchedRoute(response);
	} finally {
		if (probe !== undefined) {
			await closeSession(probe);
		}
		try {
			rmSync(scratch, { recursive: true, force: true });
		} catch {
			// Never mask the dry run's outcome with cleanup failure.
		}
	}
}

/** Validate a `--local` request the way a real run would, without sending it. */
export async function previewLocalDispatch(
	method: string,
	url: string,
	persistTo?: string
): Promise<{ persistTo: string; path: string }> {
	const persistRoot = resolvePersistRoot(persistTo);
	// Keep the URL's own spelling: placeholders such as <database-id> would be
	// percent-encoded by URL parsing.
	const pathname = url.slice(new URL(url).origin.length).split(/[?#]/)[0];
	// A real local request strips the configured API base too.
	const path = localExplorerPath(
		pathname ?? "/",
		getCloudflareApiBaseUrl({ compliance_region: await getComplianceRegion() })
	);
	if (!(await explorerHasRoute(method, path))) {
		throw new Error(
			`${NO_LOCAL_EQUIVALENT} The local explorer API does not ` +
				`implement ${method.toUpperCase()} ${path}.`
		);
	}
	return {
		persistTo:
			persistTo !== undefined && persistTo !== ""
				? persistTo
				: relative(process.cwd(), dirname(persistRoot)) || ".",
		path,
	};
}
