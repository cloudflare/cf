/**
 * Dry-Run Output Formatter
 *
 * Formats dry-run output for ALL generated CLI commands — mutating
 * (POST/PUT/PATCH/DELETE) AND read (GET/HEAD). Shows the URL, HTTP
 * method, and resolved path parameters; mutating commands additionally
 * include the assembled request body (`body` / `bodyKind`). Read
 * commands set `bodyKind: 'none'` and omit `body`.
 */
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
	 * Request headers the command sends from its own flags, such as
	 * `If-Match`. Omitted when none are set. Credentials and headers the
	 * runtime adds to every request are never listed.
	 */
	headers?: Record<string, string>;
	/**
	 * How the request body will be encoded on the wire.
	 *
	 * - `json` (default): the `body` map is JSON-serialised as a single
	 *   `application/json` payload.
	 * - `multipart`: each entry of `body` becomes a separate
	 *   `multipart/form-data` field. The preview shows file paths.
	 * - `octet-stream`: `body` is sent as raw bytes
	 *   (`application/octet-stream` or another non-JSON content type).
	 * - `none`: no request body (GET / HEAD / DELETE without body).
	 */
	bodyKind?: "json" | "multipart" | "octet-stream" | "none";
	/** Request body (for POST/PUT/PATCH/DELETE; omitted for reads). */
	body?: unknown;
}

type DryRunInput = DryRunOutput & {
	sensitiveBodyPaths?: readonly (readonly string[])[];
	/** Names of `headers` whose values are secrets. */
	sensitiveHeaders?: readonly string[];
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

export function redactDryRunHeaders(
	headers: Record<string, string>,
	names: readonly string[]
): Record<string, string> {
	const secret = new Set(names.map((name) => name.toLowerCase()));
	return Object.fromEntries(
		Object.entries(headers).map(([name, value]) => [
			name,
			secret.has(name.toLowerCase()) ? "<redacted>" : value,
		])
	);
}

/**
 * Format and print dry-run output as JSON (with syntax highlighting on TTYs).
 *
 * With `--local`, the preview names the local state and explorer path instead
 * of the API URL, and fails like a real run when the explorer has no route.
 */
export async function formatDryRun({
	sensitiveBodyPaths,
	sensitiveHeaders,
	local,
	persistTo,
	...output
}: DryRunInput): Promise<void> {
	let shown: DryRunOutput = sensitiveBodyPaths?.length
		? { ...output, body: redactDryRunBody(output.body, sensitiveBodyPaths) }
		: output;
	if (shown.headers && sensitiveHeaders?.length) {
		shown = {
			...shown,
			headers: redactDryRunHeaders(shown.headers, sensitiveHeaders),
		};
	}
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
