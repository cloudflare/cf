import { getCustomApiHeaders } from "@cloudflare/workers-utils/custom-api-headers";

/**
 * Retry a request once when its bearer token was rejected but a different
 * token is now current.
 *
 * Refreshing cf's OAuth token revokes the previous access token at once. When
 * another cf process refreshes between this process reading the token and the
 * API checking it, or the token expires during a long-running command, the
 * request fails with 401/403 even though valid credentials are stored.
 */
export type TokenRecovery = (rejected: string) => Promise<string | undefined>;

const REJECTED_STATUSES = new Set([401, 403]);

function bearerToken(headers: Headers): string | undefined {
	const match = /^Bearer (.+)$/.exec(headers.get("Authorization") ?? "");
	return match?.[1];
}

// A consumed stream cannot be sent again.
function isReplayable(input: RequestInfo | URL, init?: RequestInit): boolean {
	return !(input instanceof Request) && !(init?.body instanceof ReadableStream);
}

// `CLOUDFLARE_API_HEADERS` can replace the Authorization header after this
// layer has read it, so the token seen here may not be the one that was sent.
function authorizationIsOverridden(): boolean {
	try {
		return "authorization" in getCustomApiHeaders();
	} catch {
		return false;
	}
}

/** Wait for `promise`, but stop waiting when `signal` aborts. */
function abortable<T>(promise: Promise<T>, signal?: AbortSignal | null) {
	if (!signal) {
		return promise;
	}
	return new Promise<T>((resolve, reject) => {
		const onAbort = () => reject(signal.reason);
		if (signal.aborted) {
			onAbort();
			return;
		}
		signal.addEventListener("abort", onAbort, { once: true });
		promise.then(resolve, reject).finally(() => {
			signal.removeEventListener("abort", onAbort);
		});
	});
}

export function withTokenRecovery(
	fetchImpl: typeof globalThis.fetch,
	recover: TokenRecovery,
	onRecovered?: (token: string) => void
): typeof globalThis.fetch {
	// Rejected token -> the token that replaced it. A later attempt of the same
	// request, such as a rate-limit retry that rebuilds its headers from the
	// original credentials, starts with the replacement.
	const replacements = new Map<string, string>();

	return async (input, init) => {
		let headers: Headers | undefined;
		let sentToken: string | undefined;
		if (isReplayable(input, init) && !authorizationIsOverridden()) {
			headers = new Headers(init?.headers);
			sentToken = bearerToken(headers);
			let replacement = sentToken;
			while (replacement !== undefined && replacements.has(replacement)) {
				replacement = replacements.get(replacement);
			}
			if (sentToken !== undefined && replacement !== sentToken) {
				sentToken = replacement;
				headers.set("Authorization", `Bearer ${sentToken}`);
				init = { ...init, headers };
			}
		}

		const response = await fetchImpl(input, init);
		if (
			!REJECTED_STATUSES.has(response.status) ||
			headers === undefined ||
			sentToken === undefined
		) {
			return response;
		}
		const rejected = sentToken;
		let current: string | undefined;
		try {
			current = await abortable(
				recover(rejected).catch(() => undefined),
				init?.signal
			);
		} catch (error) {
			void response.body?.cancel().catch(() => {});
			throw error;
		}
		if (current === undefined || current === rejected) {
			return response;
		}
		void response.body?.cancel().catch(() => {});
		replacements.set(rejected, current);
		onRecovered?.(current);
		headers.set("Authorization", `Bearer ${current}`);
		return fetchImpl(input, { ...init, headers });
	};
}
