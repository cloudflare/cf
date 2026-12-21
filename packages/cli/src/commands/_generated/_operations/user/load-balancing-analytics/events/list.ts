/** @generated from user.load-balancing-analytics.events.list */
export default {
	method: "GET",
	path: () => "/user/load_balancing_analytics/events",
	query: [
		"page",
		"per_page",
		"until",
		"pool_name",
		"origin_healthy",
		"pool_id",
		"since",
		"origin_name",
		"pool_healthy",
	],
} as const;
