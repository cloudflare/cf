/**
 * Dry-Run Output Formatter
 *
 * Formats dry-run output for ALL generated CLI commands — mutating
 * (POST/PUT/PATCH/DELETE) AND read (GET/HEAD). Shows the URL, HTTP
 * method, and resolved path parameters; mutating commands additionally
 * include the assembled request body (`body` / `bodyKind`). Read
 * commands set `bodyKind: 'none'` and omit `body`.
 */
import { DRY_RUN_ACCOUNT_ID } from "./context.js";
import { fileSource } from "./input-validation.js";
import { previewLocalRequest } from "./local.js";
import { formatOutput } from "./output.js";

/**
 * Structured dry-run output data.
 * All fields are populated by the generated command handler.
 */
export interface DryRunOutput {
	/** Full CLI command path, e.g. "cf dns records create" */
	command: string;
	/** HTTP method, e.g. "POST" */
	method: string;
	/** Full API URL with resolved path parameters */
	url: string;
	/** Resolved path parameters */
	pathParams: Record<string, string>;
	/**
	 * Query-string parameters (the `?foo=bar` portion of the URL).
	 *
	 * Populated for every command — both reads (where the query is
	 * usually the only payload) and writes (where mutating ops can
	 * still carry filters / pagination flags alongside the body, e.g.
	 * `cf kv keys update --expiration-ttl 60`). Omitted when no
	 * query params are set so the dry-run JSON stays compact.
	 *
	 * Distinct from `body`: on the wire, `query` becomes
	 * `URLSearchParams` appended to the URL, never serialised as the
	 * request body. Earlier versions of the generator conflated the
	 * two, which made dry-run output misleading for mutating ops with
	 * query params.
	 */
	query?: Record<string, unknown>;
	/**
	 * How the request body will be encoded on the wire.
	 *
	 * - `json` (default): the `body` map is JSON-serialised as a single
	 *   `application/json` payload.
	 * - `multipart`: each entry of `body` becomes a separate
	 *   `multipart/form-data` field. A file shows as `<path (N bytes)>`.
	 * - `octet-stream`: `body` is sent as raw bytes
	 *   (`application/octet-stream` or another non-JSON content type). A
	 *   file read with `--file` shows as `<path (N bytes)>`.
	 * - `none`: no request body (GET / HEAD / DELETE without body).
	 */
	bodyKind?: "json" | "multipart" | "octet-stream" | "none";
	/** Request body (for POST/PUT/PATCH/DELETE; omitted for reads). */
	body?: unknown;
}

/**
 * What a generated command passes: the request it would send, as built by the
 * `prepare` function that matches its send call. The URL, query and body are
 * read from it, so they show what is sent.
 */
interface PreparedDryRun {
	command: string;
	method: string;
	pathParams: Record<string, string>;
	request: { url: string; headers: HeadersInit; body?: BodyInit | null };
}

type DryRunInput = (DryRunOutput | PreparedDryRun) & {
	sensitiveBodyPaths?: readonly (readonly string[])[];
	/** `--local`: preview the local explorer request instead of the API URL. */
	local?: boolean;
	/** `--persist-to`, if the user supplied one. */
	persistTo?: string;
};

export function redactDryRunBody(
	body: unknown,
	paths: readonly (readonly string[])[]
): unknown {
	const redact = (value: unknown, path: readonly string[]): unknown => {
		const key = path[0];
		if (key === undefined || value === null || typeof value !== "object") {
			return value;
		}
		if (Array.isArray(value)) {
			return value.map((item) => redact(item, path));
		}
		const child = (value as Record<string, unknown>)[key];
		if (child === undefined) {
			return value;
		}
		return {
			...value,
			[key]: path.length === 1 ? "<redacted>" : redact(child, path.slice(1)),
		};
	};

	let redacted = body;
	for (const path of paths) {
		redacted = redact(redacted, path);
	}
	return redacted;
}

/**
 * Format and print dry-run output as JSON (with syntax highlighting on TTYs).
 *
 * With `--local`, the preview names the local state and explorer path instead
 * of the API URL, and fails like a real run when the explorer has no route.
 */
export async function formatDryRun({
	sensitiveBodyPaths,
	local,
	persistTo,
	...input
}: DryRunInput): Promise<void> {
	const output = "request" in input ? fromRequest(input) : input;
	const shown = sensitiveBodyPaths?.length
		? { ...output, body: redactDryRunBody(output.body, sensitiveBodyPaths) }
		: output;
	if (!local) {
		formatOutput(shown);
		return;
	}
	const { url, command, method, ...rest } = shown;
	const target = await previewLocalRequest(method, url, persistTo);
	formatOutput({
		command,
		local: true,
		persistTo: target.persistTo,
		method,
		path: target.path,
		...rest,
	});
}

function fromRequest({
	command,
	method,
	pathParams,
	request,
}: PreparedDryRun): DryRunOutput {
	const url = new URL(request.url);
	const query = grouped(url.searchParams.keys(), (key) =>
		url.searchParams.getAll(key)
	);
	return {
		command,
		method,
		// Path encoding turns `<account-id>` into `%3Caccount-id%3E`.
		url: `${url.origin}${url.pathname}`.replaceAll(
			encodeURIComponent(DRY_RUN_ACCOUNT_ID),
			DRY_RUN_ACCOUNT_ID
		),
		pathParams,
		...(Object.keys(query).length > 0 ? { query } : {}),
		...bodyPreview(
			request.body,
			new Headers(request.headers).get("content-type")
		),
	};
}

function bodyPreview(
	body: BodyInit | null | undefined,
	contentType: string | null
): Pick<DryRunOutput, "bodyKind" | "body"> {
	if (body === undefined || body === null) {
		return { bodyKind: "none" };
	}
	if (body instanceof FormData) {
		return {
			bodyKind: "multipart",
			body: grouped(body.keys(), (key) =>
				body
					.getAll(key)
					.map((value) =>
						typeof value === "string" ? value : describeFile(value)
					)
			),
		};
	}
	if (typeof body !== "string") {
		// Bytes read with `--file`.
		return {
			bodyKind: "octet-stream",
			body: describeFile(body as Blob | ArrayBufferView),
		};
	}
	if (contentType !== null && /^[^;]*[/+]json\s*(;|$)/i.test(contentType)) {
		try {
			return { bodyKind: "json", body: JSON.parse(body) };
		} catch {
			return { bodyKind: "json", body };
		}
	}
	return { bodyKind: "octet-stream", body };
}

/** One value per key, or all of them when it repeats, such as `?tag=a&tag=b`. */
function grouped<T>(
	keys: Iterable<string>,
	getAll: (key: string) => T[]
): Record<string, T | T[]> {
	return Object.fromEntries(
		[...new Set(keys)].map((key) => {
			const values = getAll(key);
			return [key, values.length === 1 ? (values[0] as T) : values];
		})
	);
}

// A file shows as its path, as the user gave it, and its size, so it can't be
// mistaken for text sent as written.
function describeFile(file: Blob | ArrayBufferView): string {
	const path = fileSource(file) ?? (file instanceof File ? file.name : "blob");
	const size = file instanceof Blob ? file.size : file.byteLength;
	return `<${path} (${size} ${size === 1 ? "byte" : "bytes"})>`;
}
