/** Default timeout for API calls (60 seconds). */
export const API_TIMEOUT_MS = 60_000;

export function rateLimitRetriesEnabled(): boolean {
	return process.env.CLOUDFLARE_API_RETRY !== "0";
}
