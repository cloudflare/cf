/** @generated from zero-trust.gateway.profiles.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles`,
	query: ["filter", "search", "order_by", "direction"],
} as const;
