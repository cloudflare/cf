/** @generated from radar.zero-wire.briefings.list */
export default {
	method: "GET",
	path: () => "/radar/zero_wire/briefings",
	query: ["query", "tag", "cve", "mainAction", "limit", "offset"],
	errors: {
		400: "BadRequestError",
	},
} as const;
