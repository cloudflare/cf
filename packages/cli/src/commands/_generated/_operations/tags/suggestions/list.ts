/** @generated from tags.suggestions.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/tags/suggestions`,
	query: ["kind", "key", "q", "per_page", "cursor"],
} as const;
