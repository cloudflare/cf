/** @generated from radar.cves.list */
export default {
	method: "GET",
	path: () => "/radar/cves",
	query: [
		"query",
		"severity",
		"state",
		"kev",
		"assigner",
		"cvssSource",
		"scoreMin",
		"scoreMax",
		"dateRange",
		"dateStart",
		"dateEnd",
		"sortBy",
		"sortOrder",
		"limit",
		"offset",
		"format",
	],
	errors: {
		400: "BadRequestError",
	},
} as const;
