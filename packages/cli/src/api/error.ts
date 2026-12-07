/**
 * The raw response a request failed with, without its body.
 */
export interface RawResponse {
	readonly headers: Headers;
	readonly redirected: boolean;
	readonly status: number;
	readonly statusText: string;
	readonly type: ResponseType;
	readonly url: string;
}

/**
 * Returns the raw response of `response`.
 */
export function rawResponse(response: Response): RawResponse {
	return {
		headers: response.headers,
		redirected: response.redirected,
		status: response.status,
		statusText: response.statusText,
		type: response.type,
		url: response.url,
	};
}

/**
 * The raw response of a request that was aborted.
 */
export const abortedResponse: RawResponse = {
	headers: new Headers(),
	redirected: false,
	status: 499,
	statusText: "Client Closed Request",
	type: "error",
	url: "",
};

/**
 * The raw response of a request that failed without one.
 */
export const unknownResponse: RawResponse = {
	headers: new Headers(),
	redirected: false,
	status: 0,
	statusText: "Unknown Error",
	type: "error",
	url: "",
};

/**
 * What an `ApiError` is made from.
 */
export interface ApiErrorInit {
	message?: string;
	statusCode?: number;
	body?: unknown;
	rawResponse?: RawResponse;
	cause?: unknown;
}

function buildMessage({ message, statusCode, body }: ApiErrorInit): string {
	const lines: string[] = [];
	if (message !== undefined && message !== null) {
		lines.push(message);
	}
	if (statusCode !== undefined && statusCode !== null) {
		lines.push(`Status code: ${statusCode.toString()}`);
	}
	if (body !== undefined && body !== null) {
		lines.push(`Body: ${JSON.stringify(body, undefined, 2)}`);
	}
	return lines.join("\n");
}

/**
 * A request that failed: with an error status, or without a response.
 */
export class ApiError extends Error {
	readonly statusCode: number | undefined;
	readonly body: unknown;
	readonly rawResponse: RawResponse | undefined;
	declare readonly cause?: unknown;

	constructor(init: ApiErrorInit) {
		super(buildMessage(init));
		Object.setPrototypeOf(this, new.target.prototype);
		this.name = "ApiError";
		this.statusCode = init.statusCode;
		this.body = init.body;
		this.rawResponse = init.rawResponse;
		if (init.cause !== undefined && init.cause !== null) {
			Object.defineProperty(this, "cause", {
				value: init.cause,
				writable: true,
				configurable: true,
			});
		}
	}

	/**
	 * The ID Cloudflare gave the request, from the `x-request-id` header.
	 */
	get requestId(): string | undefined {
		return this.rawResponse?.headers?.get("x-request-id") ?? undefined;
	}
}

/**
 * A request that did not finish in time.
 */
export class ApiTimeoutError extends ApiError {
	constructor(message: string, options?: { cause?: unknown }) {
		super({ message, cause: options?.cause });
		Object.setPrototypeOf(this, new.target.prototype);
		this.name = "ApiTimeoutError";
	}
}

/**
 * Returns the error for a response with a status an operation declares an
 * error for, such as `BadRequestError` for 400: an `ApiError` whose message
 * starts with that name.
 */
export function statusError(
	name: string,
	statusCode: number,
	body: unknown,
	response: RawResponse
): ApiError {
	const error = new ApiError({
		message: name,
		statusCode,
		body,
		rawResponse: response,
	});
	error.name = name;
	return error;
}

const MAX_CAUSE_DEPTH = 10;

/**
 * Read a non-empty string `code` property from an error-like value.
 */
export function readErrorCode(error: unknown): string | undefined {
	if (
		error !== null &&
		typeof error === "object" &&
		"code" in error &&
		typeof error.code === "string" &&
		error.code.length > 0
	) {
		return error.code;
	}
	return undefined;
}

/**
 * Collect `error`, its `cause` chain, and any nested `AggregateError.errors`
 * entries with cycle and depth guards.
 */
export function collectErrorChain(error: unknown): unknown[] {
	const items: unknown[] = [];
	const seen = new Set<unknown>();

	function visit(current: unknown, depth: number): void {
		if (
			current === undefined ||
			current === null ||
			seen.has(current) ||
			depth >= MAX_CAUSE_DEPTH
		) {
			return;
		}
		seen.add(current);
		items.push(current);
		if (current instanceof AggregateError) {
			for (const entry of current.errors) {
				visit(entry, depth + 1);
			}
		}
		if (current instanceof Error && "cause" in current) {
			visit(current.cause, depth + 1);
		}
	}

	visit(error, 0);
	return items;
}

/**
 * True when `error` or any entry in its cause chain is an `AbortError` or
 * `TimeoutError` (including `AbortSignal.timeout()` rejections wrapped by
 * undici).
 */
export function isAbortOrTimeoutError(error: unknown): boolean {
	return collectErrorChain(error).some(
		(entry) =>
			entry instanceof Error &&
			(entry.name === "AbortError" || entry.name === "TimeoutError")
	);
}

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function alreadyContainsClause(existing: string, clause: string): boolean {
	if (existing === clause) {
		return true;
	}
	const pattern = new RegExp(
		`(?:^|[:\\n,]\\s*|Cause:\\s*)${escapeRegExp(clause)}(?=$|\\s*\\(|[:\\n,.]|\\s+Cause:)`
	);
	return pattern.test(existing);
}

function alreadyMentionsCode(parts: readonly string[], code: string): boolean {
	const pattern = new RegExp(
		`(?:^|[^A-Za-z0-9_])${escapeRegExp(code)}(?:$|[^A-Za-z0-9_])`
	);
	return parts.some((part) => pattern.test(part));
}

function describeErrorPart(
	error: unknown,
	existingParts: readonly string[],
	seen: Set<unknown>,
	depth: number
): string {
	if (
		error === undefined ||
		error === null ||
		seen.has(error) ||
		depth >= MAX_CAUSE_DEPTH
	) {
		return "";
	}
	seen.add(error);
	// Node reports dual-stack (IPv4 + IPv6) connection failures as an
	// AggregateError with an empty message and one error per address.
	if (error instanceof AggregateError && error.errors.length > 0) {
		return [
			...new Set(
				error.errors.map((entry) =>
					describeErrorPart(entry, existingParts, seen, depth + 1)
				)
			),
		]
			.filter(
				(part) =>
					part.length > 0 &&
					!existingParts.some((existing) =>
						alreadyContainsClause(existing, part)
					)
			)
			.join(", ");
	}
	if (error instanceof Error) {
		const code = readErrorCode(error);
		const includeCode =
			code !== undefined &&
			!error.message.includes(code) &&
			!alreadyMentionsCode(existingParts, code);
		if (!error.message) {
			return includeCode ? code : "";
		}
		if (includeCode) {
			return `${error.message} (${code})`;
		}
		return error.message;
	}
	if (typeof error === "string") {
		return error;
	}
	try {
		return JSON.stringify(error) ?? "";
	} catch {
		return "";
	}
}

/**
 * Formats an error's message followed by any distinct messages from its `cause`
 * chain on a single line, so `fetch failed` surfaces the underlying TLS, DNS,
 * or socket reason without losing causes when callers inspect the first line.
 */
export function messageWithCauses(error: unknown): string {
	const parts: string[] = [];
	const seen = new Set<unknown>();
	let current: unknown = error;
	let depth = 0;
	while (
		current !== undefined &&
		current !== null &&
		!seen.has(current) &&
		depth < MAX_CAUSE_DEPTH
	) {
		const partSeen = new Set(seen);
		seen.add(current);
		const isRedundantFetchWrapper =
			depth > 0 &&
			current instanceof TypeError &&
			current.message === "fetch failed" &&
			current.cause !== undefined;
		if (!isRedundantFetchWrapper) {
			const part = describeErrorPart(current, parts, partSeen, depth);
			if (
				part &&
				!parts.some((existing) => alreadyContainsClause(existing, part))
			) {
				parts.push(part);
			}
		}
		current = current instanceof Error ? current.cause : undefined;
		depth++;
	}
	let result = "";
	for (const part of parts) {
		if (!result) {
			result = part;
		} else if (/[.!?]$/.test(result)) {
			result += result.includes(" Cause: ") ? ` ${part}` : ` Cause: ${part}`;
		} else {
			result += `: ${part}`;
		}
	}
	return result;
}
