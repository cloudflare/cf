import {
	ApiError,
	ApiTimeoutError,
	collectErrorChain,
	messageWithCauses,
	readErrorCode,
} from "#api";

const MAX_DEBUG_DEPTH = 10;

// Only trust-chain codes belong here. Expired or hostname-mismatched certs
// will not be fixed by NODE_EXTRA_CA_CERTS or NODE_USE_SYSTEM_CA=1.
const UNTRUSTED_CA_CODES = new Set([
	"UNABLE_TO_GET_ISSUER_CERT",
	"UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
	"UNABLE_TO_VERIFY_LEAF_SIGNATURE",
	"SELF_SIGNED_CERT_IN_CHAIN",
	"DEPTH_ZERO_SELF_SIGNED_CERT",
	"CERT_UNTRUSTED",
]);

// Anchored to exact OpenSSL/Node trust-chain messages so non-network errors
// mentioning a "self-signed certificate" in validation text do not false-match.
const UNTRUSTED_CA_MESSAGE_PATTERNS = [
	/^self-signed certificate(?:\s+in certificate chain)?(?:;|$)/i,
	/^unable to verify the first certificate(?:;|$)/i,
	/^unable to get (?:local )?issuer certificate(?:;|$)/i,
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
	"UND_ERR_SOCKET",
]);

// Non-trust TLS failures are still surfaced as network errors (unwrapping
// `error.cause`), but they are kept separate from `CONNECTION_ERROR_CODES` so
// expired or hostname-mismatched certificates do not receive proxy hints.
const TLS_PROTOCOL_ERROR_CODES = new Set([
	"ERR_TLS_CERT_ALTNAME_INVALID",
	"CERT_HAS_EXPIRED",
	"CERT_NOT_YET_VALID",
	"ERR_SSL_WRONG_VERSION_NUMBER",
]);

// Node 24+ appends a Node-specific `--use-system-ca` note to some TLS errors.
// Strip it when cf prints its own tailored CA hint.
const NODE_SYSTEM_CA_SUFFIX =
	/;\s*if the root CA is installed locally, try running Node\.js with --use-system-ca(?=$|\s*\(|[:.,]|\s+Cause:)/gi;

const LOOPBACK_ECONNREFUSED_RE =
	/\bECONNREFUSED\s+(?:127\.\d+\.\d+\.\d+|::1|\[::1\]|localhost)(?::\d+)?\b/i;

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
		return UNTRUSTED_CA_MESSAGE_PATTERNS.some((pattern) =>
			pattern.test(entry.message)
		);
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

function isEnvProxyEnabled(): boolean {
	if (process.env.NODE_USE_ENV_PROXY === "1") {
		return true;
	}
	if (process.execArgv.includes("--use-env-proxy")) {
		return true;
	}
	return /(?:^|\s)--use-env-proxy(?:\s|$)/.test(process.env.NODE_OPTIONS ?? "");
}

function getProxyEnvValue(): string | undefined {
	return (
		process.env.HTTPS_PROXY ||
		process.env.https_proxy ||
		process.env.HTTP_PROXY ||
		process.env.http_proxy ||
		undefined
	);
}

function hasProxyEnv(): boolean {
	return Boolean(getProxyEnvValue());
}

function proxyTargetsLoopback(): boolean {
	const raw = getProxyEnvValue();
	if (!raw) {
		return false;
	}
	try {
		const { hostname } = new URL(raw);
		return (
			hostname === "localhost" ||
			hostname === "::1" ||
			hostname === "[::1]" ||
			hostname.startsWith("127.")
		);
	} catch {
		return false;
	}
}

function isLoopbackRefusal(chain: unknown[]): boolean {
	const refused = chain.filter(
		(entry) => readErrorCode(entry) === "ECONNREFUSED"
	);
	if (refused.length === 0) {
		return false;
	}
	return refused.every((entry) => {
		if (
			entry !== null &&
			typeof entry === "object" &&
			"address" in entry &&
			typeof entry.address === "string"
		) {
			return (
				entry.address === "::1" ||
				entry.address === "localhost" ||
				entry.address.startsWith("127.")
			);
		}
		return (
			entry instanceof Error && LOOPBACK_ECONNREFUSED_RE.test(entry.message)
		);
	});
}

function isUserAbort(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		error.statusCode === undefined &&
		error.rawResponse?.status === 499
	);
}

/**
 * True when an error (or any error in its cause chain) came from
 * `@cloudflare/workers-auth`'s `ErrorAuthServerUnreachable`, matched across
 * package versions and bundle boundaries without relying on `instanceof`.
 */
export function isAuthServerUnreachableError(error: unknown): boolean {
	return collectErrorChain(error).some(
		(entry) =>
			entry instanceof Error &&
			(entry.name === "ErrorAuthServerUnreachable" ||
				entry.toString() === "ErrorAuthServerUnreachable")
	);
}

/**
 * Sanitize potential tokens and embedded URL credentials from error output.
 * Redacts URL userinfo (`https://user:pass@host`) and anything that looks
 * like a token (40+ char alphanumeric strings).
 */
export function sanitizeErrorText(text: string): string {
	return text
		.replace(/(https?:\/\/)([^/\s@]+)@/gi, "$1[REDACTED]@")
		.replace(/[A-Za-z0-9_-]{40,}/g, "[REDACTED]");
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

function isFetchFailure(chain: unknown[]): boolean {
	return chain.some(
		(entry) =>
			entry instanceof TypeError &&
			entry.message.toLowerCase().includes("fetch failed")
	);
}

/** True when an error (or its cause chain) represents a network/TLS failure. */
export function isNetworkError(error: unknown): boolean {
	if (error instanceof ApiError && isTransportApiError(error)) {
		return true;
	}
	if (isAuthServerUnreachableError(error)) {
		return true;
	}
	const chain = collectErrorChain(error);
	if (
		isUntrustedCaError(chain) ||
		isDnsError(chain) ||
		isTimeoutError(error, chain) ||
		hasAnyCode(chain, CONNECTION_ERROR_CODES) ||
		hasAnyCode(chain, TLS_PROTOCOL_ERROR_CODES)
	) {
		return true;
	}
	return isFetchFailure(chain);
}

/** Format a network error with its cause chain for terminal display. */
export function formatNetworkErrorMessage(error: Error): string {
	// Timeout and abort errors already carry a complete user-facing message;
	// appending the underlying AbortError/TimeoutError adds noise.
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

/** Return a single-line actionable hint for common TLS, DNS, timeout, and proxy failures. */
export function getNetworkErrorHint(error: unknown): string | undefined {
	if (isUserAbort(error)) {
		return undefined;
	}
	const chain = collectErrorChain(error);

	if (isUntrustedCaError(chain)) {
		if (isSystemCaEnabled()) {
			return "Node.js did not trust the TLS certificate even with system CAs enabled. Install your corporate or Zero Trust root CA in the system trust store, or set NODE_EXTRA_CA_CERTS=<path> to its PEM file.";
		}
		if (process.platform === "win32") {
			return 'Node.js did not trust the TLS certificate (common with Cloudflare Zero Trust, WARP, or a corporate proxy). Set NODE_EXTRA_CA_CERTS to your root CA PEM file, or retry after setting $env:NODE_USE_SYSTEM_CA="1" (PowerShell) or set NODE_USE_SYSTEM_CA=1 (cmd).';
		}
		// Avoid recommending persistent NODE_USE_SYSTEM_CA=1 on macOS due to
		// Node startup stalls with network filters (nodejs/node#63313).
		if (process.platform === "darwin") {
			return "Node.js did not trust the TLS certificate (common with Cloudflare Zero Trust, WARP, or a corporate proxy). Set NODE_EXTRA_CA_CERTS=<path> to your root CA PEM file, or retry once with NODE_USE_SYSTEM_CA=1 cf ...";
		}
		return "Node.js did not trust the TLS certificate (common with Cloudflare Zero Trust, WARP, or a corporate proxy). Set NODE_EXTRA_CA_CERTS=<path> to your root CA PEM file, or retry with NODE_USE_SYSTEM_CA=1 cf ...";
	}

	if (isDnsError(chain)) {
		if (hasProxyEnv() && !isEnvProxyEnabled()) {
			return "Could not resolve the hostname. HTTPS_PROXY / HTTP_PROXY is set, but Node.js ignores it unless NODE_USE_ENV_PROXY=1 is set.";
		}
		return "Could not resolve the hostname. Check your internet connection, VPN, or DNS settings and retry.";
	}

	if (isTimeoutError(error, chain)) {
		if (hasProxyEnv() && !isEnvProxyEnabled()) {
			return "The request timed out before receiving a response. HTTPS_PROXY / HTTP_PROXY is set, but Node.js ignores it unless NODE_USE_ENV_PROXY=1 is set.";
		}
		return "The request timed out before receiving a response. Check your network connection, VPN, or firewall and retry.";
	}

	const isConnectionFailure =
		hasAnyCode(chain, CONNECTION_ERROR_CODES) ||
		(isFetchFailure(chain) && !hasAnyCode(chain, TLS_PROTOCOL_ERROR_CODES));
	if (hasProxyEnv() && isConnectionFailure) {
		if (isEnvProxyEnabled()) {
			if (!isLoopbackRefusal(chain) || proxyTargetsLoopback()) {
				return "Check your proxy settings (HTTPS_PROXY / HTTP_PROXY) and network connection, then retry.";
			}
		} else if (!isLoopbackRefusal(chain)) {
			return "HTTPS_PROXY / HTTP_PROXY is set, but Node.js ignores it unless NODE_USE_ENV_PROXY=1 is set.";
		}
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
			depth >= MAX_DEBUG_DEPTH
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
