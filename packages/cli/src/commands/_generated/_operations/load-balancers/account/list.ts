/** @generated from load-balancers.account.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/${request.account_or_zone}/${request.account_or_zone_id}/load_balancers`,
	query: ["page", "per_page", "limit", "offset"],
} as const;
