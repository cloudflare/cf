/** Dependency-free request plumbing for `--local`. */

export const NO_LOCAL_EQUIVALENT =
	"This command has no local equivalent. Re-run without --local to use the Cloudflare API.";

export const LOCAL_EXPLORER_URL = "http://localhost/cdn-cgi/local/explorer/api";

const PRODUCTION_API_BASE = "https://api.cloudflare.com/client/v4";
const ACCOUNT_PATH_RE = /^\/accounts\/[^/]+/;

let disposeRuntime: (() => Promise<void>) | undefined;

/** Dispose Miniflare if a local fetch started it. Free on non-local paths. */
export async function disposeLocalRuntime(): Promise<void> {
	const dispose = disposeRuntime;
	disposeRuntime = undefined;
	await dispose?.();
}

/** Build a fetch wrapper that starts Miniflare on first dispatch. */
export function createLocalFetch(
	options: { persistTo?: string; apiBaseUrl?: string } = {}
): typeof globalThis.fetch {
	return async function localFetch(input, init) {
		const { dispatchLocal, disposeLocalSession } =
			await import("./local-runtime.js");
		disposeRuntime = disposeLocalSession;
		return dispatchLocal(
			new Request(input, init),
			options.persistTo,
			options.apiBaseUrl
		);
	};
}

/** The local explorer path for an API URL path, without the account scope. */
export function localExplorerPath(
	pathname: string,
	apiBaseUrl: string = PRODUCTION_API_BASE
): string {
	const basePath = new URL(apiBaseUrl).pathname.replace(/\/+$/, "");
	const path = pathname.startsWith(basePath)
		? pathname.slice(basePath.length)
		: pathname;
	return path.replace(ACCOUNT_PATH_RE, "") || "/";
}

/** Where a `--local` request would go, without sending it. */
export async function previewLocalRequest(
	method: string,
	url: string,
	persistTo?: string
): Promise<{ persistTo: string; path: string }> {
	const { previewLocalDispatch } = await import("./local-runtime.js");
	return previewLocalDispatch(method, url, persistTo);
}

/** Account placeholder stripped before local dispatch. */
export const LOCAL_ACCOUNT_ID = "local";
