/** @generated from radar.cves.cwes.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/radar/cves/cwes/${request.cwe_id}`,
	query: ["format"],
	errors: {
		400: "BadRequestError",
	},
} as const;
