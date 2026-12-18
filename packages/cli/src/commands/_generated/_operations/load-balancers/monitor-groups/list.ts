/** @generated from load-balancers.monitor-groups.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/load_balancers/monitor_groups`,
	query: ["page", "per_page", "limit", "offset"],
} as const;
