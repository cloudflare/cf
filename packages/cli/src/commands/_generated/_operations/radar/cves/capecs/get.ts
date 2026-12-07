/** @generated from radar.cves.capecs.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/radar/cves/capecs/${request.capec_id}`,
	query: ["format"],
	errors: {
		400: "BadRequestError",
	},
} as const;
