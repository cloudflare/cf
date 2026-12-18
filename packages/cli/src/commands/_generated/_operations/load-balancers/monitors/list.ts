/** @generated from load-balancers.monitors.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/load_balancers/monitors`,
	query: ["page", "per_page", "limit", "offset"],
} as const;
