/** @generated from radar.cves.timeseries */
export default {
	method: "GET",
	path: () => "/radar/cves/timeseries",
	query: [
		"aggInterval",
		"name",
		"dateRange",
		"dateStart",
		"dateEnd",
		"severity",
		"state",
		"kev",
		"assigner",
		"cvssSource",
		"format",
	],
	errors: {
		400: "BadRequestError",
	},
} as const;
