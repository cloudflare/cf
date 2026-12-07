/** @generated from pay-per-use.zones.configuration.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/pay-per-use/configuration`,
	errors: {
		403: "ForbiddenError",
	},
} as const;
