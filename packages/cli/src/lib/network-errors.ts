import { ApiError, ApiTimeoutError, messageWithCauses } from "#api";

const MAX_CAUSE_DEPTH = 10;

// Only trust-chain codes belong here. Expired or hostname-mismatched certs
// will not be fixed by NODE_USE_SYSTEM_CA=1.
const UNTRUSTED_CA_CODES = new Set([
	"UNABLE_TO_GET_ISSUER_CERT",
	"UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
	"UNABLE_TO_VERIFY_LEAF_SIGNATURE",
	"SELF_SIGNED_CERT_IN_CHAIN",
	"DEPTH_ZERO_SELF_SIGNED_CERT",
	"CERT_UNTRUSTED",
]);

const UNTRUSTED_CA_MESSAGES = [
	"self-signed certificate",
	"unable to verify the first certificate",
	"unable to get local issuer certificate",
	"unable to get issuer certificate",
];

const DNS_ERROR_CODES = new Set(["ENOTFOUND", "EAI_AGAIN"]);

const TIMEOUT_ERROR_CODES = new Set([
	"UND_ERR_CONNECT_TIMEOUT",
	"UND_ERR_HEADERS_TIMEOUT",
	"UND_ERR_BODY_TIMEOUT",
	"ETIMEDOUT",
]);

const CONNECTION_ERROR_CODES = new Set([
	"ECONNREFUSED",
	"ECONNRESET",
	"EHOSTUNREACH",
	"ENETUNREACH",
	"EPIPE",
	"UND_ERR_SOCKET",
	"ERR_TLS_CERT_ALTNAME_INVALID",
	"CERT_HAS_EXPIRED",
	"CERT_NOT_YET_VALID",
	"ERR_SSL_WRONG_VERSION_NUMBER",
]);

// Node 24+ appends a Node-specific `--use-system-ca` note to some TLS errors.
// Strip it when cf prints its own tailored `NODE_USE_SYSTEM_CA=1` hint.
const NODE_SYSTEM_CA_SUFFIX =
	/;\s*if the root CA is installed locally, try running Node\.js with --use-system-ca(?=$|\s*\()/gi;

function readErrorCode(error: unknown): string | undefined {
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

function collectErrorChain(error: unknown): unknown[] {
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

function hasAnyCode(chain: unknown[], codes: ReadonlySet<string>): boolean {
	return chain.some((entry) => {
		const code = readErrorCode(entry);
		return code !== undefined && codes.has(code);
	});
}

function isUntrustedCaError(chain: unknown[]): boolean {
	if (hasAnyCode(chain, UNTRUSTED_CA_CODES)) {
		return true;
	}
	return chain.some((entry) => {
		if (!(entry instanceof Error)) {
			return false;
		}
		const lower = entry.message.toLowerCase();
		return UNTRUSTED_CA_MESSAGES.some((pattern) => lower.includes(pattern));
	});
}

function isDnsError(chain: unknown[]): boolean {
	return hasAnyCode(chain, DNS_ERROR_CODES);
}

function isTimedOutWrapper(error: unknown): boolean {
	return (
		error instanceof Error &&
		/\btimed out\b/i.test(error.message) &&
		error.cause instanceof Error &&
		(error.cause.name === "AbortError" || error.cause.name === "TimeoutError")
	);
}

function isTimeoutError(error: unknown, chain: unknown[]): boolean {
	if (error instanceof ApiTimeoutError || isTimedOutWrapper(error)) {
		return true;
	}
	if (hasAnyCode(chain, TIMEOUT_ERROR_CODES)) {
		return true;
	}
	return chain.some(
		(entry) => entry instanceof Error && entry.name === "TimeoutError"
	);
}

function isSystemCaEnabled(): boolean {
	if (process.env.NODE_USE_SYSTEM_CA === "1") {
		return true;
	}
	if (process.execArgv.includes("--use-system-ca")) {
		return true;
	}
	return /(?:^|\s)--use-system-ca(?:\s|$)/.test(process.env.NODE_OPTIONS ?? "");
}

function hasProxyEnv(): boolean {
	return Boolean(
		process.env.HTTPS_PROXY ||
		process.env.https_proxy ||
		process.env.HTTP_PROXY ||
		process.env.http_proxy
	);
}

function isUserAbort(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		error.statusCode === undefined &&
		error.rawResponse?.status === 499
	);
}

/**
 * True when an `ApiError` came from a transport failure (no HTTP response)
 * rather than an HTTP status or a Cloudflare API JSON envelope error.
 */
export function isTransportApiError(error: ApiError): boolean {
	return (
		error instanceof ApiTimeoutError ||
		(error.statusCode === undefined && error.rawResponse?.type === "error")
	);
}

/** True when an error (or its cause chain) represents a network/TLS failure. */
export function isNetworkError(error: unknown): boolean {
	if (error instanceof ApiError && isTransportApiError(error)) {
		return true;
	}
	const chain = collectErrorChain(error);
	if (
		isUntrustedCaError(chain) ||
		isDnsError(chain) ||
		isTimeoutError(error, chain) ||
		hasAnyCode(chain, CONNECTION_ERROR_CODES)
	) {
		return true;
	}
	return chain.some(
		(entry) =>
			entry instanceof TypeError &&
			entry.message.toLowerCase().includes("fetch failed")
	);
}

/** Format a network error with its cause chain for terminal display. */
export function formatNetworkErrorMessage(error: Error): string {
	// Timeout and abort errors already carry a complete user-facing message;
	// appending the underlying AbortError adds noise ("This operation was aborted").
	if (
		error instanceof ApiTimeoutError ||
		isTimedOutWrapper(error) ||
		isUserAbort(error)
	) {
		return error.message;
	}
	const chain = collectErrorChain(error);
	let message = messageWithCauses(error) || error.message;
	if (isUntrustedCaError(chain)) {
		message = message.replace(NODE_SYSTEM_CA_SUFFIX, "");
	}
	return message;
}

/** Return an actionable hint for common TLS, DNS, timeout, and proxy failures. */
export function getNetworkErrorHint(error: unknown): string | undefined {
	if (isUserAbort(error)) {
		return undefined;
	}
	const chain = collectErrorChain(error);

	if (isUntrustedCaError(chain)) {
		if (isSystemCaEnabled()) {
			return (
				"Node.js did not trust the TLS certificate even with system CAs enabled.\n" +
				"  Install your Cloudflare Zero Trust, WARP, or corporate root CA in the system trust store, or set NODE_EXTRA_CA_CERTS=<path> to its PEM file."
			);
		}
		if (process.platform === "win32") {
			return (
				"Node.js did not trust the TLS certificate (common with Cloudflare Zero Trust, WARP, or a corporate proxy).\n" +
				'  Retry after setting $env:NODE_USE_SYSTEM_CA="1" (PowerShell) or set NODE_USE_SYSTEM_CA=1 (cmd), or set NODE_EXTRA_CA_CERTS to your CA certificate file.'
			);
		}
		return (
			"Node.js did not trust the TLS certificate (common with Cloudflare Zero Trust, WARP, or a corporate proxy).\n" +
			"  Retry with NODE_USE_SYSTEM_CA=1 cf ..., or set NODE_USE_SYSTEM_CA=1 (or NODE_EXTRA_CA_CERTS=<path>) in your environment."
		);
	}

	if (isDnsError(chain)) {
		return "Could not resolve the hostname. Check your internet connection, VPN, or DNS settings and retry.";
	}

	if (isTimeoutError(error, chain)) {
		return "The request timed out before receiving a response. Check your network connection, VPN, or firewall and retry.";
	}

	if (hasProxyEnv() && isNetworkError(error)) {
		return "Check your proxy settings (HTTPS_PROXY / HTTP_PROXY) and network connection, then retry.";
	}

	return undefined;
}

/**
 * Format an error's stack plus its `cause` chain for `DEBUG` output.
 * Node's `error.stack` omits `error.cause`.
 */
export function formatDebugErrorDetails(error: Error): string | undefined {
	const sections: string[] = [];
	const seen = new Set<unknown>();

	function append(current: unknown, label: string | undefined, depth: number) {
		if (
			current === undefined ||
			current === null ||
			seen.has(current) ||
			depth >= MAX_CAUSE_DEPTH
		) {
			return;
		}
		seen.add(current);
		const prefix = label ? `${label}: ` : "";
		if (current instanceof Error) {
			const code = readErrorCode(current);
			const body =
				depth === 0
					? (current.stack ?? "")
					: (current.stack ?? current.message);
			const codeSuffix =
				code && body && !body.includes(code)
					? `\n[code]: ${code}`
					: code && depth > 0 && !body
						? `[code]: ${code}`
						: "";
			if (body || codeSuffix) {
				sections.push(`${prefix}${body}${codeSuffix}`);
			}
			if (current instanceof AggregateError) {
				for (const [index, entry] of current.errors.entries()) {
					append(entry, `[error ${index}]`, depth + 1);
				}
			}
			if ("cause" in current && current.cause !== undefined) {
				append(current.cause, "[cause]", depth + 1);
			}
		} else if (typeof current === "string") {
			sections.push(`${prefix}${current}`);
		} else {
			let serialized: string;
			try {
				serialized = JSON.stringify(current) ?? typeof current;
			} catch {
				serialized = typeof current;
			}
			sections.push(`${prefix}${serialized}`);
		}
	}

	append(error, undefined, 0);
	return sections.length > 0 ? sections.join("\n") : undefined;
}
