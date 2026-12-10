import { getCloudflareApiBaseUrl } from "@cloudflare/workers-utils/compliance";
import { API_TIMEOUT_MS } from "./api-constants.js";
import { createApiFetch } from "./api-fetch.js";
import { isUploadBody } from "./api-upload.js";
import { getAuthToken } from "./auth-token.js";
import { getComplianceRegion } from "./context.js";
import { createLocalFetch } from "./local.js";
import { getDefaultHeaders } from "./request-headers.js";
/**
 * Raw-output fetch helper.
 *
 * Bypasses the API client's response decoding so handlers
 * can stream binary or non-JSON-shaped bytes straight to stdout.
 *
 * `Client.send` reads JSON responses as text, parses them and
 * unwraps the API envelope; that
 * destroys binary payloads (KV values, R2 object bytes, signed-URL
 * downloads, etc.) and re-quotes plain-text responses.  Handlers
 * whose response MIME is `application/octet-stream` (or any other
 * non-JSON `application/*` / `text/*` type — see `deriveOutputKind`
 * in the generator) use this helper instead and write the body
 * verbatim.
 *
 * Local-mode aware: when `args.local` is set, the request is routed
 * through `createLocalFetch` (URL rewritten to the local-explorer,
 * Authorization stripped, Host pinned to localhost) — exactly the
 * same wrapper the client uses for envelope-decoded calls. Token
 * resolution is skipped in local mode so users without a Cloudflare
 * API token can still exercise local commands.
 *
 * Throws a `ApiError` on non-2xx responses so the existing
 * `handleError` rendering still applies.
 */
import { ApiError } from "#api";

/**
 * Request body for a raw-output call. Mirrors the shapes the generated
 * handlers assemble before a mutating request:
 *
 *   - `FormData`                       — multipart/form-data uploads.
 *     The boundary-bearing `Content-Type` is left for `fetch` to set.
 *   - `Buffer` / `Uint8Array` / `ArrayBuffer` — raw bytes (octet-stream,
 *     javascript, etc.). `Content-Type` defaults to
 *     `application/octet-stream` unless `contentType` overrides it.
 *   - `string`                         — sent verbatim. Used for
 *     already-serialized JSON (with `contentType: 'application/json'`).
 *   - plain object / array             — JSON-stringified, `Content-Type`
 *     defaults to `application/json`.
 */
export type RawFetchBody =
	| FormData
	| Buffer
	| Uint8Array
	| ArrayBuffer
	| string
	| Record<string, unknown>
	| unknown[];

export interface FetchRawOptions {
	/** HTTP verb. Defaults to `GET`. */
	method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	/** Optional request body (see {@link RawFetchBody}). */
	body?: RawFetchBody | null;
	/**
	 * Explicit `Content-Type` for byte / string bodies. Ignored for
	 * `FormData` (fetch sets the multipart boundary) and overridden by
	 * any `Content-Type` already present in {@link FetchRawOptions.headers}.
	 */
	contentType?: string;
	/** Extra request headers (merged over the defaults). */
	headers?: Record<string, string>;
	/**
	 * When true, route the request through a cf-spawned Miniflare's
	 * local-explorer instead of the production API. Generated handlers
	 * pass `argv.local === true`. Defaults to production routing, which
	 * is what tests / ad-hoc helpers want.
	 */
	local?: boolean;
	/** `--persist-to` value, forwarded to the local session. */
	persistTo?: string;
	/**
	 * Abort after this many milliseconds, body included. Defaults to the API
	 * timeout; `null` disables it for downloads that may run long.
	 */
	timeoutMs?: number | null;
}

/**
 * Call an arbitrary Cloudflare API path and return the raw response body
 * without decoding/parsing. Supports an optional request body so
 * mutating raw-output endpoints (e.g. AI image generation, which POSTs a
 * JSON prompt and gets back PNG bytes) bypass the client envelope on both
 * the request and response sides.
 *
 * @param path Path beginning with `/` (e.g. `/accounts/123/storage/kv/...`).
 *             The base URL is compliance-region-aware (FedRAMP →
 *             `api.fed.cloudflare.com`), overrideable via
 *             `CLOUDFLARE_API_BASE_URL`.
 * @param options HTTP verb, optional body, content-type, extra headers,
 *             and local-explorer routing. See {@link FetchRawOptions}.
 */
export async function fetchRawBytes(
	path: string,
	options: FetchRawOptions = {}
): Promise<Buffer> {
	const { response, controller } = await sendRaw(path, options, true);
	return readBody(response, controller, options.timeoutMs ?? API_TIMEOUT_MS);
}

/**
 * Like {@link fetchRawBytes}, but returns the response unread, so callers can
 * stream bodies too large to buffer.
 */
export async function fetchRawResponse(
	path: string,
	options: FetchRawOptions = {}
): Promise<Response> {
	return (await sendRaw(path, options, false)).response;
}

/**
 * Sends the request. With `idle`, the timeout bounds the wait for the
 * response and then each stretch without body data, enforced by
 * {@link readBody} through the returned controller. Otherwise it bounds the
 * whole transfer, body included.
 */
async function sendRaw(
	path: string,
	options: FetchRawOptions,
	idle: boolean
): Promise<{ response: Response; controller?: AbortController }> {
	const { method = "GET", local = false, timeoutMs = API_TIMEOUT_MS } = options;
	const baseURL = getCloudflareApiBaseUrl({
		compliance_region: await getComplianceRegion(),
	});
	const url = `${baseURL.replace(/\/+$/, "")}${path}`;

	// In local mode the URL gets rewritten and the Authorization header
	// gets stripped by `createLocalFetch`. Resolving an auth token would
	// be wasted work — and worse, it would force every `--local` user to
	// have a real Cloudflare API token configured even though the
	// request never reaches production. Skip token resolution entirely
	// when `local` is set.
	const headers: Record<string, string> = {
		...getDefaultHeaders(),
	};
	// Caller-supplied headers are applied first so a body-derived
	// `Content-Type` (set below via `??=`) never clobbers an explicit one.
	if (options.headers) {
		Object.assign(headers, options.headers);
	}
	let fetchImpl = createApiFetch(globalThis.fetch);
	if (local) {
		fetchImpl = createLocalFetch({
			persistTo: options.persistTo,
			apiBaseUrl: baseURL,
		});
		// Authorization is added below for production only — the local
		// fetch wrapper strips it anyway, but skipping the header (and
		// the upstream token lookup) keeps the local path cleanly
		// token-free.
	} else {
		const token = await getAuthToken();
		headers["Authorization"] = `Bearer ${token}`;
	}

	// Normalize the request body to a `fetch`-acceptable `BodyInit` and
	// derive a `Content-Type` when the caller hasn't pinned one. Mirrors
	// how the client serializes mutating requests so the wire shape matches.
	let body: BodyInit | undefined;
	const rawBody = options.body;
	if (rawBody !== undefined && rawBody !== null) {
		if (rawBody instanceof FormData) {
			// Let fetch set multipart/form-data + boundary.
			body = rawBody;
		} else if (
			Buffer.isBuffer(rawBody) ||
			rawBody instanceof Uint8Array ||
			rawBody instanceof ArrayBuffer
		) {
			body = rawBody as BodyInit;
			headers["Content-Type"] ??=
				options.contentType ?? "application/octet-stream";
		} else if (typeof rawBody === "string") {
			body = rawBody;
			if (options.contentType) {
				headers["Content-Type"] ??= options.contentType;
			}
		} else {
			body = JSON.stringify(rawBody);
			headers["Content-Type"] ??= options.contentType ?? "application/json";
		}
	}

	const timeout = isUploadBody(body) ? null : timeoutMs;
	const controller =
		idle && timeout !== null ? new AbortController() : undefined;
	const deadline = timeout === null ? undefined : AbortSignal.timeout(timeout);
	const onDeadline = (): void => controller?.abort(deadline?.reason);
	if (controller) {
		deadline?.addEventListener("abort", onDeadline, { once: true });
	}
	let response: Response;
	try {
		response = await fetchImpl(url, {
			method,
			headers,
			...(body !== undefined ? { body } : {}),
			...(controller
				? { signal: controller.signal }
				: deadline
					? { signal: deadline }
					: {}),
		});
	} finally {
		deadline?.removeEventListener("abort", onDeadline);
	}
	if (!response.ok) {
		// Try to extract an API-shaped error envelope for consistent
		// rendering by handleError. Falls back to a status-only error
		// for non-JSON error bodies.
		const contentType = response.headers.get("content-type") ?? "";
		let errorData: unknown;
		try {
			const text = controller
				? new TextDecoder().decode(
						await readBody(response, controller, timeout ?? 0)
					)
				: undefined;
			errorData = contentType.includes("application/json")
				? text === undefined
					? await response.json()
					: JSON.parse(text)
				: (text ?? (await response.text()));
		} catch {
			errorData = null;
		}
		throw new ApiError({
			statusCode: response.status,
			body: errorData,
			rawResponse: {
				status: response.status,
				statusText: response.statusText,
				url: response.url || url,
				headers: response.headers,
				redirected: response.redirected,
				type: response.type,
			},
		});
	}
	return { response, controller };
}

/**
 * Read a response body. With a `controller`, abort through it when no data
 * arrives for `idleMs`; without one, as for uploads, read with no deadline.
 */
async function readBody(
	response: Response,
	controller: AbortController | undefined,
	idleMs: number
): Promise<Buffer> {
	if (!controller || !response.body) {
		return Buffer.from(await response.arrayBuffer());
	}
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let timer: NodeJS.Timeout | undefined;
	const arm = (): void => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			const reason = new DOMException(
				"The operation was aborted due to timeout",
				"TimeoutError"
			);
			controller.abort(reason);
			reader.cancel(reason).catch(() => {});
		}, idleMs);
	};
	try {
		arm();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) {
				break;
			}
			chunks.push(value);
			arm();
		}
	} catch (error) {
		throw controller.signal.aborted ? controller.signal.reason : error;
	} finally {
		clearTimeout(timer);
	}
	return Buffer.concat(chunks);
}

/**
 * Write a raw payload to stdout.  Buffer or string both work; strings
 * are written as UTF-8 with no surrounding quotes / no trailing newline
 * (consumers piping to a file get exact bytes).
 */
export function writeRawOutput(value: Buffer | string): void {
	process.stdout.write(value);
}
