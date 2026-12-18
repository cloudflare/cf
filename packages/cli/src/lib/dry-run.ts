import { DRY_RUN_ACCOUNT_ID } from "./context.js";
import { fileSource } from "./input-validation.js";
import { previewLocalRequest } from "./local.js";
import { formatOutput } from "./output.js";
/**
 * Dry-Run Output Formatter
 *
 * Formats dry-run output for ALL generated CLI commands — mutating
 * (POST/PUT/PATCH/DELETE) AND read (GET/HEAD). With `--dry-run`, a
 * generated command calls the preview that matches its send call
 * (`client.preview`, `previewApiRequest`, `previewRawRequest`) with the same
 * arguments. The preview builds the request the way the send would and
 * prints it with `printDryRun`, so the output describes exactly that
 * request: method, URL, path and query parameters, and body. Commands that send no body show
 * `bodyKind: 'none'` and omit `body`.
 */
import type { PreparedRequest, PreviewSpec } from "#api";

/** Structured dry-run output data, built from the request. */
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
	 * Query-string parameters (the `?foo=bar` portion of the URL), as the
	 * strings sent; a repeated parameter is an array. Shown, possibly empty,
	 * for every command that takes query parameters, and otherwise only
	 * when the request has some.
	 */
	query?: Record<string, unknown>;
	/**
	 * How the request body is encoded on the wire. File contents are shown
	 * as `<contents of path>`, by the path they are read from.
	 *
	 * - `json`: a JSON payload (`application/json` or another `+json` type),
	 *   shown parsed.
	 * - `multipart`: `multipart/form-data`; `body` maps each field name to
	 *   its value, or to an array for a repeated field.
	 * - `octet-stream`: raw bytes (`application/octet-stream` or another
	 *   non-JSON content type).
	 * - `none`: no request body.
	 */
	bodyKind?: "json" | "multipart" | "octet-stream" | "none";
	/** Request body (for POST/PUT/PATCH/DELETE; omitted for reads). */
	body?: unknown;
}

type DryRunInput = DryRunOutput & {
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
	...output
}: DryRunInput): Promise<void> {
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

/** Print a request a preview built, instead of sending it. */
export async function printDryRun(
	request: PreparedRequest,
	argv: { local?: boolean; persistTo?: string },
	spec: PreviewSpec
): Promise<void> {
	await formatDryRun({
		...(await previewFromRequest(request, spec)),
		sensitiveBodyPaths: spec.sensitiveBodyPaths,
		local: argv.local,
		persistTo: argv.persistTo,
	});
}

/** The dry-run output for a request. */
export async function previewFromRequest(
	request: Pick<PreparedRequest, "method" | "url" | "headers" | "body">,
	spec: PreviewSpec
): Promise<DryRunOutput> {
	const url = new URL(request.url);
	const query = queryObject(url.searchParams);
	return {
		command: spec.command,
		method: request.method,
		url: restorePlaceholders(request.url.split(/[?#]/)[0] ?? request.url),
		pathParams: pathParamsFrom(url.pathname, spec),
		...(spec.query === true || Object.keys(query).length > 0 ? { query } : {}),
		...(await bodyPreview(
			request.body,
			new Headers(request.headers).get("content-type")
		)),
	};
}

// Path encoding turns a placeholder such as `<account-id>` into
// `%3Caccount-id%3E`; show it as written.
function restorePlaceholders(url: string): string {
	return url.replaceAll(
		encodeURIComponent(DRY_RUN_ACCOUNT_ID),
		DRY_RUN_ACCOUNT_ID
	);
}

function pathParamsFrom(
	pathname: string,
	spec: PreviewSpec
): Record<string, string> {
	const names: string[] = [];
	const pattern = spec.path
		.split(/\{([^}]+)\}/)
		.map((part, index) => {
			if (index % 2 === 1) {
				names.push(part);
				return "([^/]*)";
			}
			return part.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
		})
		.join("");
	const match = new RegExp(`${pattern}/?$`).exec(pathname);
	const values = new Map<string, string>();
	names.forEach((name, index) => {
		const raw = match?.[index + 1];
		if (raw !== undefined) {
			values.set(name, restorePlaceholders(decodeSegment(raw)));
		}
	});
	return Object.fromEntries(
		Object.entries(spec.pathParams).map(([name, key]) => [
			key,
			values.get(name) ?? "",
		])
	);
}

function decodeSegment(segment: string): string {
	try {
		return decodeURIComponent(segment);
	} catch {
		return segment;
	}
}

function queryObject(
	params: URLSearchParams
): Record<string, string | string[]> {
	const query: Record<string, string | string[]> = {};
	for (const [key, value] of params) {
		const previous = query[key];
		query[key] =
			previous === undefined
				? value
				: Array.isArray(previous)
					? [...previous, value]
					: [previous, value];
	}
	return query;
}

function isJson(contentType: string | null): boolean {
	return contentType !== null && /^[^;]*[/+]json\s*(;|$)/i.test(contentType);
}

async function bodyPreview(
	body: BodyInit | null | undefined,
	contentType: string | null
): Promise<Pick<DryRunOutput, "bodyKind" | "body">> {
	if (body === undefined || body === null) {
		return { bodyKind: "none" };
	}
	if (body instanceof FormData) {
		const fields: Record<string, unknown> = {};
		for (const [name, value] of body) {
			const shown = typeof value === "string" ? value : fileValue(value);
			const previous = fields[name];
			fields[name] =
				previous === undefined
					? shown
					: Array.isArray(previous)
						? [...(previous as unknown[]), shown]
						: [previous, shown];
		}
		return { bodyKind: "multipart", body: fields };
	}
	const source = typeof body === "object" ? fileSource(body) : undefined;
	if (source !== undefined) {
		return { bodyKind: "octet-stream", body: fileContents(source) };
	}
	if (typeof body === "string") {
		if (isJson(contentType)) {
			try {
				return { bodyKind: "json", body: JSON.parse(body) };
			} catch {
				return { bodyKind: "json", body };
			}
		}
		return { bodyKind: "octet-stream", body };
	}
	if (body instanceof Blob) {
		return { bodyKind: "octet-stream", body: fileValue(body) };
	}
	if (body instanceof URLSearchParams) {
		return { bodyKind: "octet-stream", body: body.toString() };
	}
	if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
		// Bytes that were not read from a file: show them as text.
		const bytes =
			body instanceof ArrayBuffer
				? new Uint8Array(body)
				: new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
		return { bodyKind: "octet-stream", body: new TextDecoder().decode(bytes) };
	}
	// Reading a stream would consume it.
	return { bodyKind: "octet-stream", body: "<stream>" };
}

function fileValue(value: Blob): string {
	return fileContents(
		fileSource(value) ?? (value instanceof File ? value.name : "blob")
	);
}

// A file is shown by its path, marked so it can't be mistaken for a value
// that is sent as written.
function fileContents(path: string): string {
	return `<contents of ${path}>`;
}
